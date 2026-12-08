import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/services/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; candidatId: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId, candidatId } = await context.params;
  const db = createAdminClient();

  const { data: election } = await db
    .from("elections")
    .select("statut")
    .eq("id", electionId)
    .maybeSingle();

  if (
    !election ||
    !["brouillon", "preparation", "programmee"].includes(election.statut)
  ) {
    return NextResponse.json(
      { error: "Modification impossible après ouverture du scrutin." },
      { status: 400 },
    );
  }

  try {
    const body = await request.json();
    const nom = typeof body.nom === "string" ? body.nom.trim() : "";
    const prenoms = typeof body.prenoms === "string" ? body.prenoms.trim() : "";
    if (!nom || !prenoms) {
      return NextResponse.json(
        { error: "Nom et prénoms obligatoires." },
        { status: 400 },
      );
    }

    const { data: updated, error } = await db
      .from("candidats")
      .update({
        nom,
        prenoms,
        poste: typeof body.poste === "string" ? body.poste.trim() || null : null,
        poste_id:
          typeof body.poste_id === "string" && body.poste_id.trim()
            ? body.poste_id.trim()
            : null,
        photo_url:
          typeof body.photo_url === "string" && body.photo_url.trim()
            ? body.photo_url.trim()
            : null,
        presentation:
          typeof body.presentation === "string"
            ? body.presentation.trim() || null
            : null,
      })
      .eq("id", candidatId)
      .eq("election_id", electionId)
      .select("*")
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: "Impossible de modifier ce candidat." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "MODIFICATION_CANDIDAT",
      entite: "candidats",
      entiteId: candidatId,
      details: { election_id: electionId },
    });

    return NextResponse.json({ candidat: updated });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; candidatId: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId, candidatId } = await context.params;
  const db = createAdminClient();

  const { data: election } = await db
    .from("elections")
    .select("statut")
    .eq("id", electionId)
    .maybeSingle();

  if (
    !election ||
    !["brouillon", "preparation", "programmee"].includes(election.statut)
  ) {
    return NextResponse.json(
      { error: "Impossible de supprimer un candidat après l'ouverture." },
      { status: 400 },
    );
  }

  const { error } = await db
    .from("candidats")
    .delete()
    .eq("id", candidatId)
    .eq("election_id", electionId);

  if (error) {
    return NextResponse.json(
      { error: "Erreur lors de la suppression du candidat." },
      { status: 500 },
    );
  }

  await logAudit({
    acteurId: auth.admin.id,
    acteurEmail: auth.admin.email,
    action: "SUPPRESSION_CANDIDAT",
    entite: "candidats",
    entiteId: candidatId,
    details: { election_id: electionId },
  });

  return NextResponse.json({ ok: true });
}
