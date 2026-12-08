import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const db = createAdminClient();
  const { data, error } = await db
    .from("journaux_audit")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(150);

  if (error) {
    return NextResponse.json(
      { error: "Impossible de charger le journal d'audit." },
      { status: 500 },
    );
  }

  return NextResponse.json({ journaux: data ?? [] });
}
