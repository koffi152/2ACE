import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { sha256Hex } from "@/lib/crypto/blind-signature";
import { logAudit } from "@/services/audit";
import type { ResultatCandidat } from "@/types/database";

/**
 * Calcule le dépouillement officiel et reproductible d'une élection clôturée.
 * Les résultats ne sont jamais modifiables manuellement : ils sont calculés
 * directement depuis les tables immuables `bulletins` et `choix_bulletins`.
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId } = await context.params;
  const db = createAdminClient();

  const { data: election } = await db
    .from("elections")
    .select("id, titre, statut")
    .eq("id", electionId)
    .maybeSingle();

  if (!election) {
    return NextResponse.json({ error: "Élection introuvable." }, { status: 404 });
  }

  if (election.statut !== "cloturee") {
    return NextResponse.json(
      {
        error:
          "Le dépouillement officiel ne peut être effectué que lorsque le scrutin est clôturé.",
      },
      { status: 400 },
    );
  }

  const [authCountRes, partCountRes, candidatsRes, bulletinsRes, choixRes] =
    await Promise.all([
      db
        .from("autorisations_vote")
        .select("id", { count: "exact", head: true })
        .eq("election_id", electionId),
      db
        .from("participations")
        .select("id", { count: "exact", head: true })
        .eq("election_id", electionId),
      db
        .from("candidats")
        .select("id, nom, prenoms, poste, ordre_affichage")
        .eq("election_id", electionId)
        .order("ordre_affichage", { ascending: true })
        .order("nom", { ascending: true }),
      db
        .from("bulletins")
        .select("id, est_blanc")
        .eq("election_id", electionId),
      db
        .from("choix_bulletins")
        .select("candidat_id")
        .eq("election_id", electionId),
    ]);

  const totalAutorises = authCountRes.count ?? 0;
  const totalParticipants = partCountRes.count ?? 0;
  const tauxParticipation =
    totalAutorises > 0
      ? Number(((totalParticipants / totalAutorises) * 100).toFixed(2))
      : 0;

  const bulletins = bulletinsRes.data ?? [];
  const totalBulletins = bulletins.length;
  const bulletinsBlancs = bulletins.filter((b) => b.est_blanc).length;
  const suffragesExprimes = totalBulletins - bulletinsBlancs;

  const voixParCandidat = new Map<string, number>();
  for (const ch of choixRes.data ?? []) {
    voixParCandidat.set(
      ch.candidat_id,
      (voixParCandidat.get(ch.candidat_id) ?? 0) + 1,
    );
  }

  const detailsCandidats: ResultatCandidat[] = (candidatsRes.data ?? [])
    .map((c) => {
      const voix = voixParCandidat.get(c.id) ?? 0;
      return {
        candidat_id: c.id,
        nom: c.nom,
        prenoms: c.prenoms,
        poste: c.poste,
        voix,
        pourcentage_exprimes:
          suffragesExprimes > 0
            ? Number(((voix / suffragesExprimes) * 100).toFixed(2))
            : 0,
        pourcentage_bulletins:
          totalBulletins > 0
            ? Number(((voix / totalBulletins) * 100).toFixed(2))
            : 0,
      };
    })
    .sort((a, b) => b.voix - a.voix);

  const canonicalPayload = JSON.stringify({
    election_id: electionId,
    total_autorises: totalAutorises,
    total_participants: totalParticipants,
    total_bulletins: totalBulletins,
    suffrages_exprimes: suffragesExprimes,
    bulletins_blancs: bulletinsBlancs,
    details_candidats: detailsCandidats,
  });

  const hashIntegrite = sha256Hex(canonicalPayload);

  const { data: saved, error } = await db
    .from("resultats")
    .upsert(
      {
        election_id: electionId,
        total_autorises: totalAutorises,
        total_participants: totalParticipants,
        taux_participation: tauxParticipation,
        total_bulletins: totalBulletins,
        suffrages_exprimes: suffragesExprimes,
        bulletins_blancs: bulletinsBlancs,
        details_candidats: detailsCandidats,
        hash_integrite: hashIntegrite,
        calcule_par: auth.admin.id,
        calcule_at: new Date().toISOString(),
        publie: false,
      },
      { onConflict: "election_id" },
    )
    .select("*")
    .single();

  if (error || !saved) {
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement du dépouillement." },
      { status: 500 },
    );
  }

  await logAudit({
    acteurId: auth.admin.id,
    acteurEmail: auth.admin.email,
    action: "DEPOUILLEMENT_OFFICIEL",
    entite: "resultats",
    entiteId: saved.id,
    details: {
      election_id: electionId,
      total_bulletins: totalBulletins,
      taux_participation: tauxParticipation,
      hash_integrite: hashIntegrite,
    },
  });

  return NextResponse.json({ resultat: saved });
}
