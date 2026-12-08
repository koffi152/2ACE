import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/services/audit";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; posteId: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId, posteId } = await context.params;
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
      { error: "Impossible de supprimer un poste après ouverture." },
      { status: 400 },
    );
  }

  const { error } = await db
    .from("postes_electoraux")
    .delete()
    .eq("id", posteId)
    .eq("election_id", electionId);

  if (error) {
    return NextResponse.json(
      { error: "Suppression du poste impossible." },
      { status: 500 },
    );
  }

  await logAudit({
    acteurId: auth.admin.id,
    acteurEmail: auth.admin.email,
    action: "SUPPRESSION_POSTE_ELECTORAL",
    entite: "postes_electoraux",
    entiteId: posteId,
    details: { election_id: electionId },
  });

  return NextResponse.json({ ok: true });
}
