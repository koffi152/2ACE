import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentAdmin } from "@/lib/auth/admin-guard";
import { logAudit } from "@/services/audit";

export async function POST() {
  const admin = await getCurrentAdmin();
  const supabase = await createClient();
  await supabase.auth.signOut();

  if (admin) {
    await logAudit({
      acteurId: admin.id,
      acteurEmail: admin.email,
      action: "DECONNEXION_ADMIN",
      entite: "administrateurs",
      entiteId: admin.id,
    });
  }

  return NextResponse.json({ ok: true });
}
