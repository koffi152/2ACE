import { VoterShell } from "@/components/voting/VoterShell";
import { VoterFlow } from "@/components/voting/VoterFlow";

export default async function VoteTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return (
    <VoterShell>
      <VoterFlow token={decodeURIComponent(token)} />
    </VoterShell>
  );
}
