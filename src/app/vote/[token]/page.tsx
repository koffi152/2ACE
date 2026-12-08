import { PublicHeader } from "@/components/shared/PublicHeader";
import { PublicFooter } from "@/components/shared/PublicFooter";
import { VoterFlow } from "@/components/voting/VoterFlow";

export default async function VoteTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <PublicHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <VoterFlow token={decodeURIComponent(token)} />
      </main>
      <PublicFooter />
    </div>
  );
}
