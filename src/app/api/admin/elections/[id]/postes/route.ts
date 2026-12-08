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
      { error: "Les postes ne peuvent plus être modifiés après ouverture." },
      { status: 400 },
    );
  }

  try {
    const body = await request.json();
    const titre = typeof body.titre === "string" ? body.titre.trim() : "";
    const description =
      typeof body.description === "string" ? body.description.trim() || null : null;

    if (!titre) {
      return NextResponse.json(
        { error: "Le titre du poste est obligatoire." },
        { status: 400 },
      );
    }

    const { data: poste, error } = await db
      .from("postes_electoraux")
      .insert({
        election_id: electionId,
        titre,
        description,
        ordre_affichage: Number(body.ordre_affichage) || 0,
      })
      .select("*")
      .single();

    if (error || !poste) {
      return NextResponse.json(
        { error: "Impossible d'ajouter ce poste électoral." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "AJOUT_POSTE_ELECTORAL",
      entite: "postes_electoraux",
      entiteId: poste.id,
      details: { election_id: electionId, titre },
    });

    return NextResponse.json({ poste }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
