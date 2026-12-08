import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  generateSecureToken,
  generateShortCode,
  sha256Hex,
} from "@/lib/crypto/blind-signature";
import { checkRateLimit, getClientIpKey } from "@/lib/crypto/rate-limit";

export async function POST(request: Request) {
  const rl = checkRateLimit(
    getClientIpKey(request, "vote-verify-otp"),
    15,
    10 * 60 * 1000,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Veuillez patienter." },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const electionId =
      typeof body.election_id === "string" ? body.election_id.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const code =
      typeof body.code === "string" ? body.code.replace(/\s+/g, "") : "";

    if (!electionId || !email || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: "Veuillez saisir le code à 6 chiffres reçu par email." },
        { status: 400 },
      );
    }

    const db = createAdminClient();

    const { data: membre } = await db
      .from("membres")
      .select("id")
      .ilike("email", email)
      .eq("actif", true)
      .maybeSingle();

    if (!membre) {
      return NextResponse.json(
        { error: "Code invalide ou expiré." },
        { status: 403 },
      );
    }

    const { data: otp } = await db
      .from("otp_verifications")
      .select("id, autorisation_id, code_hash, tentatives, expire_at, consomme")
      .eq("election_id", electionId)
      .eq("membre_id", membre.id)
      .eq("consomme", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!otp || new Date(otp.expire_at) < new Date()) {
      return NextResponse.json(
        { error: "Code expiré. Veuillez demander un nouveau code." },
        { status: 403 },
      );
    }

    if (otp.tentatives >= 5) {
      await db
        .from("otp_verifications")
        .update({ consomme: true })
        .eq("id", otp.id);
      return NextResponse.json(
        { error: "Trop d'essais incorrects. Demandez un nouveau code." },
        { status: 403 },
      );
    }

    const expectedHash = sha256Hex(`${electionId}:${membre.id}:${code}`);
    if (expectedHash !== otp.code_hash) {
      await db
        .from("otp_verifications")
        .update({ tentatives: otp.tentatives + 1 })
        .eq("id", otp.id);
      return NextResponse.json(
        { error: "Code incorrect. Vérifiez votre email et réessayez." },
        { status: 403 },
      );
    }

    // Vérifier qu'aucune participation n'existe déjà
    const { data: existingPart } = await db
      .from("participations")
      .select("id")
      .eq("election_id", electionId)
      .eq("membre_id", membre.id)
      .maybeSingle();

    if (existingPart) {
      return NextResponse.json(
        { error: "Vous avez déjà voté pour ce scrutin." },
        { status: 409 },
      );
    }

    // Consommer l'OTP de façon atomique
    const { data: consumedOtp } = await db
      .from("otp_verifications")
      .update({ consomme: true })
      .eq("id", otp.id)
      .eq("consomme", false)
      .select("id")
      .maybeSingle();

    if (!consumedOtp) {
      return NextResponse.json(
        { error: "Ce code a déjà été utilisé." },
        { status: 409 },
      );
    }

    // Révoquer tout ancien droit actif non utilisé pour cette autorisation
    // afin de respecter l'index unique "un seul droit actif par autorisation"
    await db
      .from("credentials_emis")
      .update({
        statut: "revoque",
        revoque_at: new Date().toISOString(),
        motif_revocation: "Remplacé par accès vérifié par code OTP email",
      })
      .eq("autorisation_id", otp.autorisation_id)
      .eq("statut", "actif");

    const { data: election } = await db
      .from("elections")
      .select("date_cloture")
      .eq("id", electionId)
      .maybeSingle();

    // Émettre un droit cryptographique unique à usage unique
    const rawToken = generateSecureToken(32);
    const tokenHash = sha256Hex(rawToken);
    const codeCourt = generateShortCode();

    const { error: credErr } = await db.from("credentials_emis").insert({
      election_id: electionId,
      autorisation_id: otp.autorisation_id,
      token_hash: tokenHash,
      code_court: codeCourt,
      statut: "actif",
      expire_at: election?.date_cloture ?? null,
    });

    if (credErr) {
      return NextResponse.json(
        { error: "Impossible d'initialiser votre accès au scrutin." },
        { status: 500 },
      );
    }

    await db
      .from("autorisations_vote")
      .update({
        droit_emis: true,
        droit_emis_at: new Date().toISOString(),
        statut_participation: "emis",
      })
      .eq("id", otp.autorisation_id);

    return NextResponse.json({ token: rawToken });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
