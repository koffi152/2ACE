import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Administrateur, RoleAdmin } from "@/types/database";

export async function requireAdminPage(): Promise<Administrateur> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/admin/login");
  }
  return admin;
}

export async function getCurrentAdmin(): Promise<Administrateur | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) return null;

    // 1. Lecture prioritaire via le client admin (service_role / sb_secret)
    try {
      const adminClient = createAdminClient();
      const { data: admin, error: adminError } = await adminClient
        .from("administrateurs")
        .select("id, nom_complet, email, role, actif, created_at")
        .eq("id", user.id)
        .eq("actif", true)
        .maybeSingle();

      if (!adminError && admin) {
        return {
          ...admin,
          email: admin.email ?? user.email ?? null,
        } as Administrateur;
      }
      if (adminError) {
        console.error("[admin-guard] Erreur client admin:", adminError.message);
      }
    } catch (err) {
      console.error("[admin-guard] createAdminClient:", err);
    }

    // 2. Repli sécurisé via la session authentifiée de l'utilisateur (RLS id = auth.uid())
    const { data: selfAdmin } = await supabase
      .from("administrateurs")
      .select("id, nom_complet, email, role, actif, created_at")
      .eq("id", user.id)
      .eq("actif", true)
      .maybeSingle();

    if (!selfAdmin) return null;

    return {
      ...selfAdmin,
      email: selfAdmin.email ?? user.email ?? null,
    } as Administrateur;
  } catch {
    return null;
  }
}

export async function requireAdminApi(
  requiredRole?: RoleAdmin,
): Promise<
  | { ok: true; admin: Administrateur }
  | { ok: false; response: NextResponse }
> {
  const admin = await getCurrentAdmin();

  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentification administrateur requise." },
        { status: 401 },
      ),
    };
  }

  if (requiredRole === "super_admin" && admin.role !== "super_admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Droits super-administrateur requis pour cette action." },
        { status: 403 },
      ),
    };
  }

  return { ok: true, admin };
}
