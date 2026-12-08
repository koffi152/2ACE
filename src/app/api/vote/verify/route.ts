import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sha256Hex } from "@/lib/crypto/blind-signature";
import { checkRateLimit, getClientIpKey } from "@/lib/crypto/rate-limit";

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientIpKey(request, "vote-verify"), 30, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de vérifications. Veuillez patienter quelques instants." },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (!token || token.length < 16) {
      return NextResponse.json(
        { error: "Droit de vote invalide ou incomplet." },
        { status: 400 },
      );
    }

    const tokenHash = sha256Hex(token);
    const db = createAdminClient();

    const { data: cred } = await db
      .from("credentials_emis")
      .select("id, election_id, statut, expire_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!cred) {
      return NextResponse.json(
        { error: "Ce QR Code ne correspond à aucun droit de vote valide." },
        { status: 404 },
      );
    }

    if (cred.statut === "utilise") {
      return NextResponse.json(
        {
          error:
            "Ce droit de vote a déjà été utilisé. Chaque électeur ne peut voter qu'une seule fois.",
          code: "DEJA_UTILISE",
        },
        { status: 409 },
      );
    }

    if (cred.statut === "revoque") {
      return NextResponse.json(
        {
          error:
            "Ce droit de vote a été révoqué par le bureau électoral. Utilisez le nouveau QR Code qui vous a été remis.",
          code: "REVOQUE",
        },
        { status: 403 },
      );
    }

    if (cred.expire_at && new Date(cred.expire_at) < new Date()) {
      return NextResponse.json(
        { error: "Ce droit de vote a expiré.", code: "EXPIRE" },
        { status: 403 },
      );
    }

    const { data: election } = await db
      .from("elections")
      .select(
        "id, titre, description, statut, type_scrutin, max_choix, vote_blanc_autorise, date_ouverture, date_cloture, cle_publique_n, cle_publique_e",
      )
      .eq("id", cred.election_id)
      .maybeSingle();

    if (!election) {
      return NextResponse.json({ error: "Scrutin introuvable." }, { status: 404 });
    }

    if (election.statut !== "ouverte") {
      const msg =
        election.statut === "preparation" || election.statut === "brouillon"
          ? "Ce scrutin n'est pas encore ouvert au vote."
          : "Ce scrutin est désormais clôturé.";
      return NextResponse.json(
        { error: msg, code: "SCRUTIN_NON_OUVERT", election_titre: election.titre },
        { status: 403 },
      );
    }

    const now = new Date();
    if (election.date_ouverture && new Date(election.date_ouverture) > now) {
      return NextResponse.json(
        { error: "La période de vote n'a pas encore commencé." },
        { status: 403 },
      );
    }
    if (election.date_cloture && new Date(election.date_cloture) < now) {
      return NextResponse.json(
        { error: "La date limite de vote est dépassée." },
        { status: 403 },
      );
    }

    if (!election.cle_publique_n || !election.cle_publique_e) {
      return NextResponse.json(
        { error: "Les paramètres cryptographiques du scrutin ne sont pas initialisés." },
        { status: 500 },
      );
    }

    const { data: candidats } = await db
      .from("candidats")
      .select("id, nom, prenoms, poste, poste_id, photo_url, presentation, ordre_affichage")
      .eq("election_id", election.id)
      .order("ordre_affichage", { ascending: true })
      .order("nom", { ascending: true });

    return NextResponse.json({
      election,
      candidats: candidats ?? [],
    });
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }
}
