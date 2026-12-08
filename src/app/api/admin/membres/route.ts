import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeMembreInput } from "@/services/membres";
import { logAudit } from "@/services/audit";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const statut = searchParams.get("statut") || "tous";

  const admin = createAdminClient();
  let query = admin
    .from("membres")
    .select("*")
    .order("nom", { ascending: true })
    .order("prenoms", { ascending: true });

  if (statut === "actifs") query = query.eq("actif", true);
  if (statut === "inactifs") query = query.eq("actif", false);

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Impossible de charger la liste des membres." },
      { status: 500 },
    );
  }

  const filtered = q
    ? (data ?? []).filter((m) => {
        const hay = [
          m.reference_membre,
          m.nom,
          m.prenoms,
          m.email,
          m.telephone,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
    : data ?? [];

  return NextResponse.json({ membres: filtered });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = normalizeMembreInput(body);
    if (parsed.error || !parsed.data) {
      return NextResponse.json(
        { error: parsed.error || "Données invalides." },
        { status: 400 },
      );
    }

    const db = createAdminClient();

    // Vérification des doublons (référence ou email)
    if (parsed.data.reference_membre) {
      const { data: dupRef } = await db
        .from("membres")
        .select("id")
        .eq("reference_membre", parsed.data.reference_membre)
        .maybeSingle();
      if (dupRef) {
        return NextResponse.json(
          { error: `La référence ${parsed.data.reference_membre} existe déjà.` },
          { status: 409 },
        );
      }
    }

    if (parsed.data.email) {
      const { data: dupEmail } = await db
        .from("membres")
        .select("id")
        .ilike("email", parsed.data.email)
        .maybeSingle();
      if (dupEmail) {
        return NextResponse.json(
          { error: `L'adresse email ${parsed.data.email} est déjà enregistrée.` },
          { status: 409 },
        );
      }
    }

    const { data: created, error } = await db
      .from("membres")
      .insert(parsed.data)
      .select("*")
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: "Erreur lors de l'ajout du membre." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "AJOUT_MEMBRE",
      entite: "membres",
      entiteId: created.id,
      details: { reference_membre: created.reference_membre },
    });

    return NextResponse.json({ membre: created }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Requête invalide." },
      { status: 400 },
    );
  }
}
