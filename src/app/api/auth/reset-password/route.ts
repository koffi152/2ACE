import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIpKey } from "@/lib/crypto/rate-limit";

export async function POST(request: Request) {
  const rl = checkRateLimit(
    getClientIpKey(request, "admin-reset"),
    5,
    15 * 60 * 1000,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de demandes. Veuillez patienter." },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email) {
      return NextResponse.json(
        { error: "Veuillez saisir votre adresse email." },
        { status: 400 },
      );
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin.replace(/\/+$/, "")}/admin/login`,
    });

    // Réponse neutre pour ne pas révéler si l'email existe
    return NextResponse.json({
      ok: true,
      message:
        "Si un compte administrateur correspond à cet email, un lien de réinitialisation a été envoyé.",
    });
  } catch {
    return NextResponse.json(
      { error: "Impossible d'envoyer la demande." },
      { status: 500 },
    );
  }
}
