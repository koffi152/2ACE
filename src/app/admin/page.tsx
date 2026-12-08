import { requireAdminPage } from "@/lib/auth/admin-guard";
import { DashboardClient } from "@/components/admin/DashboardCharts";

export default async function AdminDashboardPage() {
  await requireAdminPage();
  return <DashboardClient />;
}
