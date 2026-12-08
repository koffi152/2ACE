import crypto from "crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sha256Hex } from "@/lib/crypto/blind-signature";
import { checkRateLimit, getClientIpKey } from "@/lib/crypto/rate-limit";
import {
  isEmailServiceConfigured,
  sendOtpCodeEmail,
} from "@/lib/email/resend";

export async function POST(request: Request) {
  const rl = checkRateLimit(
    getClientIpKey(request, "vote-req-otp"),
    8,
    10 * 60 * 1000,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Trop de demandes. Réessayez dans ${rl.retryAfterSeconds} secondes.`,
      },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const electionId =
      typeof body.election_id === "string" ? body.election_id.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!electionId || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Veuillez sélectionner un scrutin et saisir une adresse email valide." },
        { status: 400 },
      );
    }

    const db = createAdminClient();

    // 1. Vérifier que le scrutin est bien ouvert
    const { data: election } = await db
      .from("elections")
      .select("id, titre, statut, date_ouverture, date_cloture")
      .eq("id", electionId)
      .maybeSingle();

    if (!election || election.statut !== "ouverte") {
      return NextResponse.json(
        { error: "Ce scrutin n'est pas ouvert au vote." },
        { status: 403 },
      );
    }

    const now = new Date();
    if (election.date_ouverture && new Date(election.date_ouverture) > now) {
      return NextResponse.json(
        { error: "Le scrutin n'a pas encore commencé." },
        { status: 403 },
      );
    }
    if (election.date_cloture && new Date(election.date_cloture) < now) {
      return NextResponse.json(
        { error: "La date limite du scrutin est dépassée." },
        { status: 403 },
      );
    }

    // 2. Vérifier que l'email appartient à un membre actif
    const { data: membre } = await db
      .from("membres")
      .select("id, nom, prenoms, email, actif")
      .ilike("email", email)
      .eq("actif", true)
      .maybeSingle();

    if (!membre) {
      return NextResponse.json(
        {
          error:
            "Cette adresse email ne correspond à aucun membre actif enregistré.",
        },
        { status: 404 },
      );
    }

    // 3. Vérifier l'autorisation pour cette élection et l'absence de participation préalable
    const { data: aut } = await db
      .from("autorisations_vote")
      .select("id, statut_participation")
      .eq("election_id", electionId)
      .eq("membre_id", membre.id)
      .maybeSingle();

    if (!aut) {
      return NextResponse.json(
        { error: "Vous n'êtes pas inscrit sur la liste électorale de ce scrutin." },
        { status: 403 },
      );
    }

    const { data: existingPart } = await db
      .from("participations")
      .select("id")
      .eq("election_id", electionId)
      .eq("membre_id", membre.id)
      .maybeSingle();

    if (aut.statut_participation === "utilise" || existingPart) {
      return NextResponse.json(
        { error: "Vous avez déjà voté pour ce scrutin." },
        { status: 409 },
      );
    }

    // 4. Générer un code à 6 chiffres cryptographiquement aléatoire (valable 10 min)
    const code = crypto.randomInt(100000, 1000000).toString();
    const codeHash = sha256Hex(`${electionId}:${membre.id}:${code}`);
    const expireAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    // Invalider d'éventuels anciens codes non consommés
    await db
      .from("otp_verifications")
      .update({ consomme: true })
      .eq("election_id", electionId)
      .eq("membre_id", membre.id)
      .eq("consomme", false);

    const { error: insertErr } = await db.from("otp_verifications").insert({
      election_id: electionId,
      membre_id: membre.id,
      autorisation_id: aut.id,
      code_hash: codeHash,
      expire_at: expireAt,
    });

    if (insertErr) {
      console.error("[vote/request-otp] insert:", insertErr);
      return NextResponse.json(
        {
          error:
            "Impossible de générer le code. Vérifiez que la migration 0004_otp_verifications.sql a été exécutée.",
        },
        { status: 500 },
      );
    }

    const sent = await sendOtpCodeEmail({
      to: membre.email || email,
      membreNom: `${membre.nom} ${membre.prenoms}`,
      electionTitre: election.titre,
      code,
    });

    if (!sent.ok) {
      return NextResponse.json(
        { error: sent.error || "Échec de l'envoi du code par email." },
        { status: 500 },
      );
    }

    const devFallback =
      !isEmailServiceConfigured() && process.env.NODE_ENV !== "production";

    return NextResponse.json({
      ok: true,
      message: devFallback
        ? "Mode test local (RESEND_API_KEY absente) : consultez le code à 6 chiffres dans le terminal du serveur."
        : "Un code de vérification à 6 chiffres vient d'être envoyé à votre adresse email.",
    });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
