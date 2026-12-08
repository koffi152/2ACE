import Link from "next/link";
import { ChartNoAxesCombined, LockKeyhole, ArrowRight } from "lucide-react";
import { PublicHeader } from "@/components/shared/PublicHeader";
import { PublicFooter } from "@/components/shared/PublicFooter";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ScalePattern } from "@/components/ui/ScalePattern";
import { HoverCard } from "@/components/ui/MotionPrimitives";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function ResultsIndexPage() {
  let published: Array<{
    election_id: string;
    total_autorises: number;
    total_participants: number;
    taux_participation: number;
    total_bulletins: number;
    publie_at: string | null;
    election: {
      id: string;
      titre: string;
      cloturee_at: string | null;
    } | null;
  }> = [];

  try {
    const db = createAdminClient();
    const { data } = await db
      .from("resultats")
      .select(
        "election_id, total_autorises, total_participants, taux_participation, total_bulletins, publie_at, election:elections!inner(id, titre, cloturee_at, statut)",
      )
      .eq("publie", true)
      .eq("election.statut", "publiee")
      .order("publie_at", { ascending: false });

    published = (data ?? []).map((row) => ({
      ...row,
      election: Array.isArray(row.election) ? row.election[0] : row.election,
    }));
  } catch {
    published = [];
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <PublicHeader />

      {/* En-tête Vert Nuit « Le Sceau et la Lagune » */}
      <section className="bg-lagune relative overflow-hidden border-b-2 border-b-[#D5A84B] text-white">
        <ScalePattern tone="dark" />
        <div className="relative mx-auto max-w-[1240px] px-5 py-12 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
            2ACE · Transparence officielle
          </p>
          <h1 className="type-h1 mt-1.5 text-white">Résultats publiés</h1>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 py-10 sm:px-6">
        {published.length === 0 ? (
          <EmptyState
            icon={<LockKeyhole className="h-5 w-5" strokeWidth={1.75} />}
            title="Aucun résultat publié"
            description="Les procès-verbaux et résultats s'affichent ici après clôture officielle et dépouillement."
            action={
              <Link href="/">
                <Button variant="outline">Retour à l'accueil</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {published.map((item) => (
              <HoverCard
                key={item.election_id}
                className="flex flex-col justify-between gap-4 border-t-2 border-t-[#D5A84B] p-6"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="success">Publié</Badge>
                    {item.publie_at && (
                      <span className="tabular-stat text-xs text-[#5B6B62]">
                        {new Date(item.publie_at).toLocaleDateString("fr-FR")}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-[#123D2B]">
                    {item.election?.titre || "Scrutin associatif"}
                  </h2>
                  <div className="tabular-stat flex flex-wrap gap-4 pt-1 text-xs text-[#5B6B62]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#145B42]">
                      <ChartNoAxesCombined
                        className="h-3.5 w-3.5"
                        strokeWidth={1.75}
                      />
                      {item.taux_participation} % de participation
                    </span>
                    <span>{item.total_bulletins} bulletins dépouillés</span>
                  </div>
                </div>
                <Link href={`/resultats/${item.election_id}`}>
                  <Button className="w-full sm:w-auto">
                    Consulter le procès-verbal
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </Button>
                </Link>
              </HoverCard>
            ))}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
