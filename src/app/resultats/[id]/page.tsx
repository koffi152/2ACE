import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { VoterShell } from "@/components/voting/VoterShell";
import { PrintPvButton } from "@/components/shared/ResultsCharts";
import { createAdminClient } from "@/lib/supabase/admin";
import { analyserResultatsScrutin } from "@/services/resultats/tie-detection";
import type { ResultatCandidat } from "@/types/database";

export const dynamic = "force-dynamic";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function CandidateRows({
  candidats,
  winnerId,
  tiedIds,
}: {
  candidats: ResultatCandidat[];
  winnerId: string | null;
  tiedIds: string[];
}) {
  return (
    <ol className="divide-y divide-[#E3E9E5] border-y border-[#E3E9E5]">
      {candidats.map((c) => {
        const isWinner = winnerId === c.candidat_id;
        const isTied = tiedIds.includes(c.candidat_id);
        return (
          <li key={c.candidat_id} className="py-4">
            <div className="flex items-baseline justify-between gap-4">
              <div className="min-w-0">
                <p className="text-base font-semibold text-[#123D2B]">
                  {c.nom} {c.prenoms}
                  {isWinner && (
                    <span className="ml-2 text-sm font-medium text-[#145B42]">Élu(e)</span>
                  )}
                  {isTied && (
                    <span className="ml-2 text-sm font-medium text-[#8A6516]">À égalité</span>
                  )}
                </p>
                {c.poste && <p className="text-sm text-[#5B6B62]">{c.poste}</p>}
              </div>
              <p className="shrink-0 text-right tabular-nums">
                <span className="text-base font-semibold text-[#123D2B]">
                  {c.voix} {c.voix > 1 ? "voix" : "voix"}
                </span>
                <span className="ml-3 text-sm text-[#5B6B62]">{c.pourcentage_exprimes} %</span>
              </p>
            </div>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#EEF2EF] print:border print:border-[#CBD5CF]">
              <div
                className={`h-full rounded-full ${isWinner ? "bg-[#145B42]" : isTied ? "bg-[#D5A84B]" : "bg-[#7FA592]"}`}
                style={{ width: `${Math.min(100, Math.max(0, c.pourcentage_exprimes))}%` }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default async function ResultatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: electionId } = await params;
  const db = createAdminClient();

  const { data: resultat } = await db
    .from("resultats")
    .select(
      "*, election:elections!inner(id, titre, description, type_scrutin, date_ouverture, date_cloture, cloturee_at, publiee_at, statut, tour, election_parent_id)",
    )
    .eq("election_id", electionId)
    .eq("publie", true)
    .eq("election.statut", "publiee")
    .maybeSingle();

  if (!resultat) {
    notFound();
  }

  const election = Array.isArray(resultat.election)
    ? resultat.election[0]
    : resultat.election;

  const tour = election?.tour ?? 1;
  const candidats = (resultat.details_candidats ?? []) as ResultatCandidat[];
  const analyse = analyserResultatsScrutin(candidats, tour);
  const statutResultat = resultat.statut_resultat ?? analyse.statut_resultat;
  const isTieRound1 = statutResultat === "egalite_detectee";
  const isPersistentTie = statutResultat === "egalite_persistante";
  const isExceptionalDecision = statutResultat === "departage_exceptionnel";
  const winner =
    !isTieRound1 && !isPersistentTie && !isExceptionalDecision
      ? analyse.vainqueur
      : null;
  const tiedIds =
    isTieRound1 || isPersistentTie || isExceptionalDecision
      ? analyse.candidats_egalite_ids
      : [];

  let premierTour: {
    total_participants: number;
    taux_participation: number;
    details_candidats: ResultatCandidat[];
  } | null = null;

  if (tour === 2 && election?.election_parent_id) {
    const { data: parentRes } = await db
      .from("resultats")
      .select("total_participants, taux_participation, details_candidats")
      .eq("election_id", election.election_parent_id)
      .maybeSingle();
    if (parentRes) {
      premierTour = {
        total_participants: parentRes.total_participants,
        taux_participation: parentRes.taux_participation,
        details_candidats: (parentRes.details_candidats ?? []) as ResultatCandidat[],
      };
    }
  }

  const chiffres: Array<[string, string | number]> = [
    ["Électeurs inscrits", resultat.total_autorises],
    ["Votants", resultat.total_participants],
    ["Participation", `${resultat.taux_participation} %`],
    ["Suffrages exprimés", resultat.suffrages_exprimes],
    ["Bulletins blancs", resultat.bulletins_blancs],
    ["Bulletins nuls", resultat.bulletins_nuls ?? 0],
  ];

  return (
    <VoterShell wide>
      <div className="flex items-center justify-between gap-4 print:hidden">
        <Link
          href="/resultats"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A5A52] hover:text-[#123D2B]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Résultats
        </Link>
        <PrintPvButton />
      </div>

      <header className="mt-8">
        <p className="text-sm text-[#5B6B62]">
          Procès-verbal · {tour === 2 ? "Second tour" : "Premier tour"}
          {resultat.publie_at && ` · Publié le ${formatDate(resultat.publie_at)}`}
        </p>
        <h1 className="mt-1.5 text-2xl font-bold leading-tight text-[#123D2B] sm:text-3xl">
          {election?.titre}
        </h1>
      </header>

      {/* Issue du scrutin */}
      <section className="mt-8">
        {winner && (
          <div className="border-l-[3px] border-[#145B42] py-1 pl-4">
            <p className="text-sm text-[#5B6B62]">
              {tour === 2 ? "Élu(e) à l'issue du second tour" : "Élu(e)"}
            </p>
            <p className="mt-0.5 text-xl font-bold text-[#123D2B]">
              {winner.nom} {winner.prenoms}
              {winner.poste && (
                <span className="font-medium text-[#4A5A52]"> — {winner.poste}</span>
              )}
            </p>
            <p className="mt-1 text-[15px] text-[#4A5A52] tabular-nums">
              {winner.voix} voix sur {resultat.suffrages_exprimes} suffrages exprimés (
              {winner.pourcentage_exprimes} %)
            </p>
          </div>
        )}

        {isTieRound1 && (
          <div className="border-l-[3px] border-[#D5A84B] py-1 pl-4">
            <p className="text-xl font-bold text-[#123D2B]">
              Égalité détectée – Aucun vainqueur désigné
            </p>
            <p className="mt-1 text-[15px] leading-relaxed text-[#4A5A52]">
              Plusieurs candidats ont obtenu le même nombre de voix. Un second tour
              sera organisé afin de les départager.
            </p>
          </div>
        )}

        {isPersistentTie && (
          <div className="border-l-[3px] border-[#D5A84B] py-1 pl-4">
            <p className="text-xl font-bold text-[#123D2B]">
              Égalité persistante – Aucun vainqueur désigné
            </p>
            <p className="mt-1 text-[15px] leading-relaxed text-[#4A5A52]">
              Les candidats restent à égalité à l&apos;issue du second tour. La
              procédure prévue par les statuts de la 2ACE s&apos;applique.
            </p>
          </div>
        )}

        {isExceptionalDecision && resultat.decision_exceptionnelle && (
          <div className="border-l-[3px] border-[#145B42] py-1 pl-4">
            <p className="text-sm text-[#5B6B62]">
              Décision statutaire après égalité persistante
            </p>
            <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-[#123D2B]">
              {resultat.decision_exceptionnelle}
            </p>
          </div>
        )}
      </section>

      {/* Résultats par candidat */}
      <section className="mt-10 print:break-inside-avoid">
        <h2 className="mb-3 text-base font-semibold text-[#123D2B]">
          Résultats par candidat
        </h2>
        <CandidateRows
          candidats={candidats}
          winnerId={winner?.candidat_id ?? null}
          tiedIds={tiedIds}
        />
      </section>

      {/* Participation */}
      <section className="mt-10 print:break-inside-avoid">
        <h2 className="mb-3 text-base font-semibold text-[#123D2B]">Participation</h2>
        <dl className="grid grid-cols-1 border-t border-[#E3E9E5] sm:grid-cols-2 sm:gap-x-10">
          {chiffres.map(([label, val]) => (
            <div
              key={label}
              className="flex items-baseline justify-between border-b border-[#E3E9E5] py-3"
            >
              <dt className="text-[15px] text-[#4A5A52]">{label}</dt>
              <dd className="text-[15px] font-semibold text-[#123D2B] tabular-nums">{val}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Rappel du premier tour */}
      {tour === 2 && premierTour && (
        <section className="mt-12 print:break-inside-avoid">
          <h2 className="text-base font-semibold text-[#123D2B]">Premier tour</h2>
          <p className="mb-3 mt-0.5 text-sm text-[#5B6B62] tabular-nums">
            {premierTour.total_participants} votants · participation{" "}
            {premierTour.taux_participation} %
          </p>
          <CandidateRows
            candidats={premierTour.details_candidats}
            winnerId={null}
            tiedIds={analyserResultatsScrutin(premierTour.details_candidats, 1).candidats_egalite_ids}
          />
        </section>
      )}
    </VoterShell>
  );
}
