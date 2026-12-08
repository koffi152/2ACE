import React from "react";
import { getCurrentAdmin } from "@/lib/auth/admin-guard";
import { AdminShell } from "@/components/admin/AdminShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();

  // Sur /admin/login, le middleware autorise l'accès sans session : on affiche uniquement le contenu.
  if (!admin) {
    return <>{children}</>;
  }

  return <AdminShell admin={admin}>{children}</AdminShell>;
}
