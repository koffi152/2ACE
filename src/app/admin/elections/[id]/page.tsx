import { requireAdminPage } from "@/lib/auth/admin-guard";
import { ElectionDetailManager } from "@/components/admin/ElectionDetailManager";

export default async function AdminElectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminPage();
  const { id } = await params;

  return <ElectionDetailManager electionId={id} adminRole={admin.role} />;
}
