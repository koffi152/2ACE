import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, Award, Scale, ShieldAlert } from "lucide-react";
import { PublicHeader } from "@/components/shared/PublicHeader";
import { PublicFooter } from "@/components/shared/PublicFooter";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ScalePattern } from "@/components/ui/ScalePattern";
import { ResultBar } from "@/components/ui/ResultBar";
import { PrintPvButton } from "@/components/shared/ResultsCharts";
import { createAdminClient } from "@/lib/supabase/admin";
import { analyserResultatsScrutin } from "@/services/resultats/tie-detection";
import type { ResultatCandidat } from "@/types/database";

export const dynamic = "force-dynamic";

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

  // Si c'est un second tour, récupérer aussi les résultats du 1er tour pour distinction claire
  let premierTourResultat: {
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
      premierTourResultat = {
        total_participants: parentRes.total_participants,
        taux_participation: parentRes.taux_participation,
        details_candidats: (parentRes.details_candidats ??
          []) as ResultatCandidat[],
      };
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4] print:bg-white">
      <PublicHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-5 py-10 sm:px-6 print:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/resultats"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145B42] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Tous les résultats publiés
          </Link>
          <PrintPvButton />
        </div>

        {/* En-tête officiel du Procès-Verbal */}
        <Card className="print:border-0 print:shadow-none">
          <CardContent className="space-y-5 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(18,61,43,0.10)] pb-5">
              <div className="flex items-center gap-3.5">
                <Image
                  src="/logo-aac-esatic.png"
                  alt="Logo officiel 2ACE"
                  width={44}
                  height={58}
                  className="object-contain"
                />
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#145B42]">
                    2ACE — Association des Anciens Caïmans de l'ESATIC
                  </p>
                  <h1 className="mt-0.5 text-xl font-bold text-[#123D2B] sm:text-2xl">
                    Procès-Verbal — {election?.titre}
                  </h1>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="gold">
                  {tour === 2 ? "Second tour" : "Premier tour"}
                </Badge>
                <Badge variant="success">Résultats publiés</Badge>
              </div>
            </div>

            {/* Cas 1 : Égalité détectée (Tour 1) */}
            {isTieRound1 && (
              <div className="rounded-[20px] border border-[#D5A84B] bg-[#F6EBCF]/55 p-6">
                <div className="flex items-start gap-3.5">
                  <Scale
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#0B2A1E]"
                    strokeWidth={1.75}
                  />
                  <div className="space-y-1.5">
                    <h2 className="text-lg font-bold text-[#0B2A1E]">
                      Égalité détectée – Aucun vainqueur désigné
                    </h2>
                    <p className="text-sm leading-relaxed text-[#26332D]">
                      Plusieurs candidats ont obtenu le même nombre de voix. Un
                      second tour sera organisé afin de les départager.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Cas 2 : Égalité persistante (Tour 2) */}
            {isPersistentTie && (
              <div className="rounded-[20px] border border-[#A15C07]/40 bg-amber-50 p-6">
                <div className="flex items-start gap-3.5">
                  <ShieldAlert
                    className="mt-0.5 h-6 w-6 shrink-0 text-[#A15C07]"
                    strokeWidth={1.75}
                  />
                  <div className="space-y-1.5">
                    <h2 className="text-lg font-bold text-[#123D2B]">
                      Égalité persistante – Aucun vainqueur désigné
                    </h2>
                    <p className="text-sm leading-relaxed text-[#26332D]">
                      Les candidats restent à égalité à l'issue du second tour.
                      La procédure exceptionnelle prévue par les statuts de la
                      2ACE s'applique.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Cas 3 : Décision exceptionnelle statutaire enregistrée */}
            {isExceptionalDecision && resultat.decision_exceptionnelle && (
              <div className="rounded-[20px] border border-[#145B42]/30 bg-[#EAF2ED] p-6 space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#145B42]">
                  Décision exceptionnelle statutaire (suite à égalité persistante)
                </p>
                <p className="text-sm leading-relaxed text-[#123D2B] whitespace-pre-line">
                  {resultat.decision_exceptionnelle}
                </p>
              </div>
            )}

            {/* Cas 4 : Vainqueur unique proclamé */}
            {winner && (
              <div className="bg-lagune relative overflow-hidden rounded-[20px] border-t-2 border-t-[#D5A84B] p-6 text-white">
                <ScalePattern tone="dark" />
                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
                      <Award className="h-4 w-4" strokeWidth={1.75} />
                      {tour === 2
                        ? "Vainqueur définitif (Second tour)"
                        : "En tête du scrutin"}
                    </span>
                    <p className="text-2xl font-extrabold text-white">
                      {winner.nom} {winner.prenoms}
                    </p>
                    {winner.poste && (
                      <p className="text-xs text-white/75">{winner.poste}</p>
                    )}
                  </div>
                  <div className="tabular-stat sm:text-right">
                    <p className="text-3xl font-extrabold text-[#D5A84B]">
                      {winner.pourcentage_exprimes} %
                    </p>
                    <p className="text-xs text-white/80">
                      {winner.voix} voix sur {resultat.suffrages_exprimes}{" "}
                      suffrages exprimés
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Indicateurs de participation */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: "Électeurs autorisés", val: resultat.total_autorises },
                { label: "Participants", val: resultat.total_participants },
                { label: "Participation", val: `${resultat.taux_participation} %` },
                { label: "Suffrages exprimés", val: resultat.suffrages_exprimes },
                { label: "Bulletins blancs", val: resultat.bulletins_blancs },
                { label: "Bulletins nuls", val: resultat.bulletins_nuls ?? 0 },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-[12px] border border-[rgba(18,61,43,0.08)] bg-[#F4F6F4] p-3.5"
                >
                  <p className="text-[11px] font-medium text-[#5B6B62]">
                    {s.label}
                  </p>
                  <p className="tabular-stat mt-1 text-xl font-bold text-[#123D2B]">
                    {s.val}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Classement complet du tour affiché */}
        <Card className="print:break-inside-avoid">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#123D2B]">
              {tour === 2
                ? "Résultats définitifs — Second tour"
                : "Classement officiel par candidat"}
            </h2>
            {resultat.publie_at && (
              <span className="tabular-stat text-xs text-[#5B6B62]">
                Publié le{" "}
                {new Date(resultat.publie_at).toLocaleString("fr-FR")}
              </span>
            )}
          </CardHeader>
          <CardContent className="space-y-5">
            {candidats.map((c, idx) => (
              <ResultBar
                key={c.candidat_id}
                rank={idx + 1}
                name={`${c.nom} ${c.prenoms}`}
                poste={c.poste}
                votes={c.voix}
                percentage={c.pourcentage_exprimes}
                isWinner={Boolean(winner && winner.candidat_id === c.candidat_id)}
              />
            ))}
          </CardContent>
        </Card>

        {/* Rappel distinct du premier tour si on consulte le second tour */}
        {tour === 2 && premierTourResultat && (
          <Card className="print:break-inside-avoid">
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#123D2B]">
                Rappel — Résultats du premier tour
              </h2>
              <span className="tabular-stat text-xs text-[#5B6B62]">
                Participation : {premierTourResultat.taux_participation} % (
                {premierTourResultat.total_participants} votants)
              </span>
            </CardHeader>
            <CardContent className="space-y-4">
              {premierTourResultat.details_candidats.map((c, idx) => (
                <ResultBar
                  key={c.candidat_id}
                  rank={idx + 1}
                  name={`${c.nom} ${c.prenoms}`}
                  poste={c.poste}
                  votes={c.voix}
                  percentage={c.pourcentage_exprimes}
                />
              ))}
            </CardContent>
          </Card>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
