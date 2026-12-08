import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const db = createAdminClient();
    const { data, error } = await db
      .from("resultats")
      .select(
        "id, election_id, total_autorises, total_participants, taux_participation, total_bulletins, suffrages_exprimes, bulletins_blancs, details_candidats, hash_integrite, publie_at, election:elections!inner(id, titre, description, type_scrutin, date_ouverture, date_cloture, cloturee_at, publiee_at, statut)",
      )
      .eq("publie", true)
      .eq("election.statut", "publiee")
      .order("publie_at", { ascending: false });

    if (error) {
      return NextResponse.json({ resultats: [] });
    }

    return NextResponse.json({ resultats: data ?? [] });
  } catch {
    return NextResponse.json({ resultats: [] });
  }
}
