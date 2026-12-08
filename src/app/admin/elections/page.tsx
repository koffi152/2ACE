import { requireAdminPage } from "@/lib/auth/admin-guard";
import { ElectionsManager } from "@/components/admin/ElectionsManager";

export default async function AdminElectionsPage() {
  await requireAdminPage();
  return <ElectionsManager />;
}
