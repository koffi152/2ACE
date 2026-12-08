import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { blindSignMessage, sha256Hex } from "@/lib/crypto/blind-signature";
import { checkRateLimit, getClientIpKey } from "@/lib/crypto/rate-limit";

/**
 * ÉTAPE 1 DU PROTOCOLE ANONYME (Domaine Émargement) :
 * - Vérifie le droit de vote (token_hash) et l'ouverture du scrutin.
 * - Marque atomiquement le droit comme `utilise` et enregistre l'émargement (`participations`).
 * - Signe à l'aveugle le message `blinded_message` sans jamais connaître le jeton de bulletin
 *   ni le choix de l'électeur.
 */
export async function POST(request: Request) {
  const rl = checkRateLimit(getClientIpKey(request, "vote-sign"), 15, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Veuillez patienter." },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const blindedMessage =
      typeof body.blinded_message === "string" ? body.blinded_message.trim() : "";

    if (!token || !blindedMessage || !/^[0-9a-fA-F]+$/.test(blindedMessage)) {
      return NextResponse.json(
        { error: "Paramètres cryptographiques invalides." },
        { status: 400 },
      );
    }

    const tokenHash = sha256Hex(token);
    const db = createAdminClient();

    const { data: cred } = await db
      .from("credentials_emis")
      .select("id, election_id, autorisation_id, statut, expire_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!cred || cred.statut !== "actif") {
      return NextResponse.json(
        { error: "Droit de vote invalide, révoqué ou déjà utilisé." },
        { status: 403 },
      );
    }

    if (cred.expire_at && new Date(cred.expire_at) < new Date()) {
      return NextResponse.json(
        { error: "Ce droit de vote a expiré." },
        { status: 403 },
      );
    }

    const { data: election } = await db
      .from("elections")
      .select("id, statut, date_ouverture, date_cloture, cle_publique_n, cle_privee_chiffree")
      .eq("id", cred.election_id)
      .maybeSingle();

    if (
      !election ||
      election.statut !== "ouverte" ||
      !election.cle_publique_n ||
      !election.cle_privee_chiffree
    ) {
      return NextResponse.json(
        { error: "Ce scrutin n'est pas ouvert au vote." },
        { status: 403 },
      );
    }

    const now = new Date();
    if (election.date_ouverture && new Date(election.date_ouverture) > now) {
      return NextResponse.json(
        { error: "Le scrutin n'est pas encore ouvert." },
        { status: 403 },
      );
    }
    if (election.date_cloture && new Date(election.date_cloture) < now) {
      return NextResponse.json(
        { error: "Le scrutin est clôturé." },
        { status: 403 },
      );
    }

    // Récupérer l'autorisation pour obtenir membre_id
    const { data: aut } = await db
      .from("autorisations_vote")
      .select("id, membre_id")
      .eq("id", cred.autorisation_id)
      .single();

    if (!aut) {
      return NextResponse.json(
        { error: "Autorisation de vote introuvable." },
        { status: 404 },
      );
    }

    // Verrou atomique anti-concurrence : on ne consomme le droit que s'il est encore 'actif'
    const { data: consumed, error: consumeErr } = await db
      .from("credentials_emis")
      .update({
        statut: "utilise",
        utilise_at: now.toISOString(),
      })
      .eq("id", cred.id)
      .eq("statut", "actif")
      .select("id")
      .maybeSingle();

    if (consumeErr || !consumed) {
      return NextResponse.json(
        { error: "Ce droit de vote vient déjà d'être utilisé." },
        { status: 409 },
      );
    }

    // Enregistrement de l'émargement (contrainte UNIQUE (election_id, membre_id))
    const { error: partErr } = await db.from("participations").insert({
      election_id: election.id,
      membre_id: aut.membre_id,
      credential_id: cred.id,
    });

    if (partErr) {
      return NextResponse.json(
        { error: "Une participation a déjà été enregistrée pour ce membre." },
        { status: 409 },
      );
    }

    await db
      .from("autorisations_vote")
      .update({ statut_participation: "utilise" })
      .eq("id", aut.id);

    // Signature aveugle RSA-2048
    const blindedSignature = blindSignMessage(
      blindedMessage,
      election.cle_privee_chiffree,
      election.cle_publique_n,
    );

    return NextResponse.json({
      blinded_signature: blindedSignature,
    });
  } catch (err) {
    console.error("[vote/sign]", err);
    return NextResponse.json(
      { error: "Erreur lors de l'émission de la signature aveugle." },
      { status: 500 },
    );
  }
}
