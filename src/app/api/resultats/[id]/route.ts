import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id: electionId } = await context.params;
  const db = createAdminClient();

  const { data: resultat, error } = await db
    .from("resultats")
    .select(
      "*, election:elections!inner(id, titre, description, type_scrutin, date_ouverture, date_cloture, cloturee_at, publiee_at, statut)",
    )
    .eq("election_id", electionId)
    .eq("publie", true)
    .eq("election.statut", "publiee")
    .maybeSingle();

  if (error || !resultat) {
    return NextResponse.json(
      { error: "Résultats non disponibles ou scrutin non encore publié." },
      { status: 404 },
    );
  }

  const { data: historique } = await db
    .from("journaux_audit")
    .select("action, created_at, details")
    .eq("entite_id", electionId)
    .in("action", [
      "CREATION_ELECTION",
      "STATUT_ELECTION_OUVERTE",
      "STATUT_ELECTION_CLOTUREE",
      "DEPOUILLEMENT_OFFICIEL",
      "STATUT_ELECTION_PUBLIEE",
    ])
    .order("created_at", { ascending: true });

  return NextResponse.json({
    resultat,
    historique: historique ?? [],
  });
}
