import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/services/audit";

/**
 * Enregistre la décision exceptionnelle statutaire en cas d'égalité persistante au second tour.
 * Aucun tirage au sort automatique n'est jamais effectué par le système.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId } = await context.params;
  const db = createAdminClient();

  try {
    const body = await request.json();
    const decision =
      typeof body.decision === "string" ? body.decision.trim() : "";

    if (decision.length < 15) {
      return NextResponse.json(
        {
          error:
            "Veuillez rédiger la procédure exceptionnelle statutaire retenue (au moins 15 caractères).",
        },
        { status: 400 },
      );
    }

    const { data: resultat } = await db
      .from("resultats")
      .select("id, statut_resultat")
      .eq("election_id", electionId)
      .maybeSingle();

    if (
      !resultat ||
      !["egalite_persistante", "departage_exceptionnel"].includes(
        resultat.statut_resultat ?? "",
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Cette procédure s'applique uniquement en cas d'égalité persistante au second tour.",
        },
        { status: 400 },
      );
    }

    const { data: updated, error } = await db
      .from("resultats")
      .update({
        statut_resultat: "departage_exceptionnel",
        decision_exceptionnelle: decision,
        decision_enregistree_par: auth.admin.id,
        decision_enregistree_at: new Date().toISOString(),
      })
      .eq("id", resultat.id)
      .select("*")
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: "Impossible d'enregistrer la décision exceptionnelle." },
        { status: 500 },
      );
    }

    await logAudit({
      acteurId: auth.admin.id,
      acteurEmail: auth.admin.email,
      action: "DECISION_EXCEPTIONNELLE_EGALITE",
      entite: "resultats",
      entiteId: resultat.id,
      details: { election_id: electionId },
    });

    return NextResponse.json({ resultat: updated });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
