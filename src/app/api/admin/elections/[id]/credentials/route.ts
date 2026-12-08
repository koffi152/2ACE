import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  generateSecureToken,
  generateShortCode,
  sha256Hex,
} from "@/lib/crypto/blind-signature";
import { buildVoteUrl, generateQrDataUrl } from "@/lib/qr/generate";
import { logAudit } from "@/services/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id: electionId } = await context.params;
  const origin = new URL(request.url).origin;
  const db = createAdminClient();

  const { data: election } = await db
    .from("elections")
    .select("id, titre, statut, date_cloture")
    .eq("id", electionId)
    .maybeSingle();

  if (!election) {
    return NextResponse.json({ error: "Élection introuvable." }, { status: 404 });
  }

  if (!["preparation", "ouverte"].includes(election.statut)) {
    return NextResponse.json(
      {
        error:
          "Les droits de vote ne peuvent être émis que lorsque l'élection est en préparation ou ouverte.",
      },
      { status: 400 },
    );
  }

  // Récupérer les autorisations qui n'ont pas encore de droit actif ni déjà utilisé
  const { data: autorisations, error: authErr } = await db
    .from("autorisations_vote")
    .select(
      "id, membre_id, droit_emis, statut_participation, membre:membres(id, reference_membre, nom, prenoms, email)",
    )
    .eq("election_id", electionId)
    .in("statut_participation", ["non_emis", "revoque"]);

  if (authErr) {
    return NextResponse.json(
      { error: "Impossible de lire les électeurs autorisés." },
      { status: 500 },
    );
  }

  if (!autorisations || autorisations.length === 0) {
    return NextResponse.json(
      {
        error:
          "Tous les électeurs autorisés disposent déjà d'un droit de vote actif ou utilisé.",
      },
      { status: 400 },
    );
  }

  const emitted: Array<{
    credential_id: string;
    autorisation_id: string;
    code_court: string;
    membre_nom: string;
    membre_reference: string | null;
    membre_email: string | null;
    vote_url: string;
    qr_data_url: string;
  }> = [];

  for (const aut of autorisations) {
    // Vérification défensive anti double-émission
    const { data: activeExisting } = await db
      .from("credentials_emis")
      .select("id")
      .eq("autorisation_id", aut.id)
      .in("statut", ["actif", "utilise"])
      .maybeSingle();

    if (activeExisting) continue;

    const rawToken = generateSecureToken(32);
    const tokenHash = sha256Hex(rawToken);
    const codeCourt = generateShortCode();

    const { data: cred, error: insertErr } = await db
      .from("credentials_emis")
      .insert({
        election_id: electionId,
        autorisation_id: aut.id,
        token_hash: tokenHash,
        code_court: codeCourt,
        statut: "actif",
        expire_at: election.date_cloture ?? null,
      })
      .select("id")
      .single();

    if (insertErr || !cred) continue;

    await db
      .from("autorisations_vote")
      .update({
        droit_emis: true,
        droit_emis_at: new Date().toISOString(),
        statut_participation: "emis",
      })
      .eq("id", aut.id);

    const voteUrl = buildVoteUrl(rawToken, origin);
    const qrDataUrl = await generateQrDataUrl(voteUrl);
    const membreObj = Array.isArray(aut.membre) ? aut.membre[0] : aut.membre;

    emitted.push({
      credential_id: cred.id,
      autorisation_id: aut.id,
      code_court: codeCourt,
      membre_nom: membreObj
        ? `${membreObj.nom} ${membreObj.prenoms}`
        : "Membre",
      membre_reference: membreObj?.reference_membre ?? null,
      membre_email: membreObj?.email ?? null,
      vote_url: voteUrl,
      qr_data_url: qrDataUrl,
    });
  }

  await logAudit({
    acteurId: auth.admin.id,
    acteurEmail: auth.admin.email,
    action: "EMISSION_DROITS_VOTE",
    entite: "credentials_emis",
    entiteId: electionId,
    details: { nombre_emis: emitted.length },
  });

  return NextResponse.json({
    election_titre: election.titre,
    emitted,
  });
}
