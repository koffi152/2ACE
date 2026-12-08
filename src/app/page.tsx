import { PublicHeader } from "@/components/shared/PublicHeader";
import { PublicFooter } from "@/components/shared/PublicFooter";
import { HomeMotion } from "@/components/shared/HomeMotion";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateQrDataUrl } from "@/lib/qr/generate";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let openElections: Array<{
    id: string;
    titre: string;
    date_cloture: string | null;
  }> = [];
  let totalMembers = 0;
  let totalElections = 0;
  let publishedCount = 0;
  let liveVoteQrDataUrl: string | null = null;

  try {
    const db = createAdminClient();
    const [openRes, membersRes, electionsRes, pubRes] = await Promise.all([
      db
        .from("elections")
        .select("id, titre, date_cloture")
        .eq("statut", "ouverte")
        .order("created_at", { ascending: false }),
      db
        .from("membres")
        .select("id", { count: "exact", head: true })
        .eq("actif", true),
      db.from("elections").select("id", { count: "exact", head: true }),
      db
        .from("resultats")
        .select("id", { count: "exact", head: true })
        .eq("publie", true),
    ]);

    openElections = openRes.data ?? [];
    totalMembers = membersRes.count ?? 0;
    totalElections = electionsRes.count ?? 0;
    publishedCount = pubRes.count ?? 0;

    if (openElections.length > 0) {
      const baseUrl = (
        process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
      ).replace(/\/+$/, "");
      liveVoteQrDataUrl = await generateQrDataUrl(`${baseUrl}/vote`);
    }
  } catch {
    // Page accessible même avant configuration complète
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <PublicHeader />
      <HomeMotion
        openElections={openElections}
        totalMembers={totalMembers}
        totalElections={totalElections}
        publishedCount={publishedCount}
        liveVoteQrDataUrl={liveVoteQrDataUrl}
      />
      <PublicFooter />
    </div>
  );
}
