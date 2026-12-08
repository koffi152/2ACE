import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const db = createAdminClient();

  const [membresRes, electionsRes, credsRes, partRes, auditRes] =
    await Promise.all([
      db.from("membres").select("id, actif"),
      db
        .from("elections")
        .select("id, titre, statut, date_ouverture, date_cloture, created_at")
        .order("created_at", { ascending: false }),
      db.from("credentials_emis").select("id, election_id, statut"),
      db.from("participations").select("id, election_id"),
      db
        .from("journaux_audit")
        .select("id, action, entite, acteur_email, created_at")
        .order("created_at", { ascending: false })
        .limit(6),
    ]);

  const membres = membresRes.data ?? [];
  const elections = electionsRes.data ?? [];
  const creds = credsRes.data ?? [];
  const participations = partRes.data ?? [];

  const totalMembres = membres.length;
  const membresActifs = membres.filter((m) => m.actif).length;
  const totalElections = elections.length;
  const enPreparation = elections.filter((e) =>
    ["brouillon", "preparation", "programmee"].includes(e.statut),
  ).length;
  const ouvertes = elections.filter((e) => e.statut === "ouverte").length;
  const cloturees = elections.filter((e) =>
    ["cloturee", "publiee"].includes(e.statut),
  ).length;

  const droitsEmis = creds.filter((c) => c.statut !== "revoque").length;
  const totalParticipations = participations.length;
  const tauxParticipationGlobal =
    droitsEmis > 0
      ? Number(((totalParticipations / droitsEmis) * 100).toFixed(1))
      : 0;

  const participationParElection = elections.slice(0, 6).map((e) => {
    const emis = creds.filter(
      (c) => c.election_id === e.id && c.statut !== "revoque",
    ).length;
    const part = participations.filter((p) => p.election_id === e.id).length;
    return {
      titre: e.titre.length > 20 ? `${e.titre.slice(0, 20)}…` : e.titre,
      droits_emis: emis,
      participations: part,
      taux: emis > 0 ? Math.round((part / emis) * 100) : 0,
    };
  });

  const repartitionStatuts = [
    { nom: "Programmées", valeur: enPreparation },
    { nom: "Ouvertes", valeur: ouvertes },
    { nom: "Terminées", valeur: cloturees },
    {
      nom: "Annulées",
      valeur: elections.filter((e) => e.statut === "annulee").length,
    },
  ].filter((item) => item.valeur > 0);

  const upcomingElections = elections
    .filter((e) => ["brouillon", "preparation", "programmee", "ouverte"].includes(e.statut))
    .slice(0, 4);

  return NextResponse.json({
    kpis: {
      total_membres: totalMembres,
      membres_actifs: membresActifs,
      total_elections: totalElections,
      elections_preparation: enPreparation,
      elections_ouvertes: ouvertes,
      elections_cloturees: cloturees,
      droits_emis: droitsEmis,
      participations: totalParticipations,
      taux_participation: tauxParticipationGlobal,
    },
    charts: {
      participation_par_election: participationParElection,
      repartition_statuts: repartitionStatuts,
    },
    recent_activities: auditRes.data ?? [],
    upcoming_elections: upcomingElections,
  });
}
