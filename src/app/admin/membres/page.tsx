import { requireAdminPage } from "@/lib/auth/admin-guard";
import { MembresManager } from "@/components/admin/MembresManager";

export default async function AdminMembresPage() {
  await requireAdminPage();
  return <MembresManager />;
}
