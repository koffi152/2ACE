import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, Award } from "lucide-react";
import { PublicHeader } from "@/components/shared/PublicHeader";
import { PublicFooter } from "@/components/shared/PublicFooter";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { ScalePattern } from "@/components/ui/ScalePattern";
import { ResultBar } from "@/components/ui/ResultBar";
import { PrintPvButton } from "@/components/shared/ResultsCharts";
import { createAdminClient } from "@/lib/supabase/admin";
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
      "*, election:elections!inner(id, titre, description, type_scrutin, date_ouverture, date_cloture, cloturee_at, publiee_at, statut)",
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

  const candidats = (resultat.details_candidats ?? []) as ResultatCandidat[];
  const winner = candidats.length > 0 && candidats[0].voix > 0 ? candidats[0] : null;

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
              <Badge variant="success">Résultats publiés</Badge>
            </div>

            {/* Vainqueur mis en avant (vert profond + filet or) */}
            {winner && (
              <div className="bg-lagune relative overflow-hidden rounded-[20px] border-t-2 border-t-[#D5A84B] p-6 text-white">
                <ScalePattern tone="dark" />
                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
                      <Award className="h-4 w-4" strokeWidth={1.75} />
                      En tête du scrutin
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { label: "Électeurs autorisés", val: resultat.total_autorises },
                { label: "Participants", val: resultat.total_participants },
                { label: "Participation", val: `${resultat.taux_participation} %` },
                { label: "Suffrages exprimés", val: resultat.suffrages_exprimes },
                { label: "Bulletins blancs", val: resultat.bulletins_blancs },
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

        {/* Classement complet en barres horizontales animées */}
        <Card className="print:break-inside-avoid">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#123D2B]">
              Classement officiel par candidat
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
                isWinner={idx === 0 && c.voix > 0}
              />
            ))}
          </CardContent>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
