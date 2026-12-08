import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIpKey } from "@/lib/crypto/rate-limit";
import { logAudit } from "@/services/audit";

export async function POST(request: Request) {
  const rl = checkRateLimit(
    getClientIpKey(request, "admin-login"),
    10,
    15 * 60 * 1000,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Trop de tentatives de connexion. Réessayez dans ${rl.retryAfterSeconds} secondes.`,
      },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Veuillez saisir votre adresse email et votre mot de passe." },
        { status: 400 },
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Identifiants invalides." },
        { status: 401 },
      );
    }

    let adminRecord: {
      id: string;
      nom_complet: string;
      role: string;
      actif: boolean;
    } | null = null;
    let lookupError: string | null = null;

    // 1. Lecture via client admin (service_role / sb_secret)
    try {
      const adminClient = createAdminClient();
      const res = await adminClient
        .from("administrateurs")
        .select("id, nom_complet, role, actif")
        .eq("id", data.user.id)
        .maybeSingle();

      if (res.error) {
        lookupError = res.error.message;
        console.error("[auth/login] Erreur lecture administrateurs (adminClient):", res.error);
      } else {
        adminRecord = res.data;
      }
    } catch (err) {
      lookupError = err instanceof Error ? err.message : "Erreur client serveur";
      console.error("[auth/login] Exception adminClient:", err);
    }

    // 2. Repli via la session authentifiée (politique RLS id = auth.uid())
    if (!adminRecord) {
      const selfRes = await supabase
        .from("administrateurs")
        .select("id, nom_complet, role, actif")
        .eq("id", data.user.id)
        .maybeSingle();

      if (!selfRes.error && selfRes.data) {
        adminRecord = selfRes.data;
        lookupError = null;
      } else if (selfRes.error && !lookupError) {
        lookupError = selfRes.error.message;
      }
    }

    if (lookupError && !adminRecord) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error: `Erreur de configuration Supabase lors de la vérification du compte administrateur : ${lookupError}`,
        },
        { status: 500 },
      );
    }

    if (!adminRecord) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error:
            "Ce compte n'est pas autorisé à accéder à l'espace administrateur.",
        },
        { status: 403 },
      );
    }

    if (!adminRecord.actif) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Ce compte administrateur est désactivé." },
        { status: 403 },
      );
    }

    await logAudit({
      acteurId: adminRecord.id,
      acteurEmail: email,
      action: "CONNEXION_ADMIN",
      entite: "administrateurs",
      entiteId: adminRecord.id,
      details: { role: adminRecord.role },
    });

    return NextResponse.json({
      admin: {
        id: adminRecord.id,
        nom_complet: adminRecord.nom_complet,
        role: adminRecord.role,
        email,
      },
    });
  } catch (err) {
    console.error("[auth/login]", err);
    return NextResponse.json(
      {
        error:
          "Erreur lors de la connexion. Vérifiez la configuration Supabase (.env.local).",
      },
      { status: 500 },
    );
  }
}
