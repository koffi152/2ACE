import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeMembreInput } from "@/services/membres";
import { logAudit } from "@/services/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const body = await request.json();
    const db = createAdminClient();

    // Cas simple : activation / désactivation uniquement
    if (
      Object.keys(body).length === 1 &&
      typeof body.actif === "boolean"
    ) {
      const { data: updated, error } = await db
        .from("membres")
        .update({ actif: body.actif })
        .eq("id", id)
        .select("*")
        .single();

      if (error || !updated) {
        return NextResponse.json(
          { error: "Membre introuvable ou mise à jour impossible." },
          { status: 404 },
        );
      }

      await logAudit({
        acteurId: auth.admin.id,
        acteurEmail: auth.admin.email,
        action: body.actif ? "REACTIVATION_MEMBRE" : "DESACTIVATION_MEMBRE",
        entite: "membres",
        entiteId: id,
      });

      return NextResponse.json({ membre: updated });
    }

    const parsed = normalizeMembreInput(body);
    if (parsed.error || !parsed.data) {
      return NextResponse.json(
        { error: parsed.error || "Données invalides." },
        { status: 400 },
      );
    }

    if (parsed.data.reference_membre) {
      const { data: dupRef } = await db
        .from("membres")
        .select("id")
        .eq("reference_membre", parsed.data.reference_membre)
        .neq("id", id)
        .maybeSingle();
      if (dupRef) {
        return NextResponse.json(
          { error: `La référence ${parsed.data.reference_membre} est déjà utilisée.` },
          { status: 409 },
        );
      }
    }

    if (parsed.data.email) {
      const { data: dupEmail } = await db
        .from("membres")
        .select("id")
        .ilike("email", parsed.data.email)
        .neq("id", id)
        .maybeSingle();
      if (dupEmail) {
        return NextResponse.json(
          { error: `L'email ${parsed.data.email} est déjà utilisé par un autre membre.` },
          { status: 409 },
        );
      }
    }

    const { data: updated, error } = await db
      .from("membres")
      .update(parsed.data)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: "Impossible de modifier ce membre." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "MODIFICATION_MEMBRE",
      entite: "membres",
      entiteId: id,
    });

    return NextResponse.json({ membre: updated });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = createAdminClient();

  const { count: participationsCount } = await db
    .from("participations")
    .select("id", { count: "exact", head: true })
    .eq("membre_id", id);

  if ((participationsCount ?? 0) > 0) {
    return NextResponse.json(
      {
        error:
          "Ce membre a déjà participé à un scrutin : désactivez-le plutôt que de le supprimer.",
      },
      { status: 400 },
    );
  }

  const { error } = await db.from("membres").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "Impossible de supprimer ce membre." },
      { status: 500 },
    );
  }

  await logAudit({
    acteurId: auth.admin.id,
    acteurEmail: auth.admin.email,
    action: "SUPPRESSION_MEMBRE",
    entite: "membres",
    entiteId: id,
  });

  return NextResponse.json({ ok: true });
}
