import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const db = createAdminClient();
    const { data, error } = await db
      .from("elections")
      .select("id, titre, date_cloture")
      .eq("statut", "ouverte")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ elections: [] });
    }

    return NextResponse.json({ elections: data ?? [] });
  } catch {
    return NextResponse.json({ elections: [] });
  }
}
