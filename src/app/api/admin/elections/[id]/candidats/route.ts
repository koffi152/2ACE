import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/services/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId } = await context.params;

  try {
    const body = await request.json();
    const nom = typeof body.nom === "string" ? body.nom.trim() : "";
    const prenoms = typeof body.prenoms === "string" ? body.prenoms.trim() : "";
    const poste = typeof body.poste === "string" ? body.poste.trim() || null : null;
    const posteId =
      typeof body.poste_id === "string" && body.poste_id.trim()
        ? body.poste_id.trim()
        : null;
    const photoUrl =
      typeof body.photo_url === "string" && body.photo_url.trim()
        ? body.photo_url.trim()
        : null;
    const presentation =
      typeof body.presentation === "string"
        ? body.presentation.trim() || null
        : null;
    const ordreAffichage =
      typeof body.ordre_affichage === "number" &&
      Number.isFinite(body.ordre_affichage)
        ? body.ordre_affichage
        : 0;

    if (!nom || !prenoms) {
      return NextResponse.json(
        { error: "Le nom et les prénoms du candidat sont obligatoires." },
        { status: 400 },
      );
    }

    const db = createAdminClient();
    const { data: election } = await db
      .from("elections")
      .select("id, statut")
      .eq("id", electionId)
      .maybeSingle();

    if (!election) {
      return NextResponse.json({ error: "Élection introuvable." }, { status: 404 });
    }

    if (!["brouillon", "preparation", "programmee"].includes(election.statut)) {
      return NextResponse.json(
        { error: "Les candidats ne peuvent être ajoutés qu'avant ouverture." },
        { status: 400 },
      );
    }

    const { data: candidat, error } = await db
      .from("candidats")
      .insert({
        election_id: electionId,
        nom,
        prenoms,
        poste,
        poste_id: posteId,
        photo_url: photoUrl,
        presentation,
        ordre_affichage: ordreAffichage,
      })
      .select("*")
      .single();

    if (error || !candidat) {
      return NextResponse.json(
        { error: "Impossible d'ajouter le candidat." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "AJOUT_CANDIDAT",
      entite: "candidats",
      entiteId: candidat.id,
      details: { election_id: electionId },
    });

    return NextResponse.json({ candidat }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
