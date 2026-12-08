import type { StatutElection, TypeScrutin } from "@/types/database";

const VALID_TYPES: TypeScrutin[] = ["uninominal", "plurinominal", "referendum"];

export const ALLOWED_TRANSITIONS: Record<StatutElection, StatutElection[]> = {
  brouillon: ["preparation", "programmee", "annulee"],
  preparation: ["brouillon", "programmee", "ouverte", "annulee"],
  programmee: ["brouillon", "ouverte", "annulee"],
  ouverte: ["cloturee", "annulee"],
  cloturee: ["publiee", "ouverte"], // cloturee -> ouverte exige super_admin + motif explicite
  publiee: [],
  annulee: [],
};

export function validateElectionPayload(body: Record<string, unknown>): {
  data?: {
    titre: string;
    description: string | null;
    type_scrutin: TypeScrutin;
    max_choix: number;
    vote_blanc_autorise: boolean;
    date_ouverture: string | null;
    date_cloture: string | null;
  };
  error?: string;
} {
  const titre = typeof body.titre === "string" ? body.titre.trim() : "";
  if (!titre || titre.length < 3) {
    return { error: "Le titre de l'élection doit contenir au moins 3 caractères." };
  }

  const description =
    typeof body.description === "string" && body.description.trim()
      ? body.description.trim()
      : null;

  const typeScrutin: TypeScrutin =
    typeof body.type_scrutin === "string" &&
    VALID_TYPES.includes(body.type_scrutin as TypeScrutin)
      ? (body.type_scrutin as TypeScrutin)
      : "uninominal";

  const rawMax = Number(body.max_choix ?? 1);
  const maxChoix =
    typeScrutin === "uninominal" || typeScrutin === "referendum"
      ? 1
      : Number.isInteger(rawMax) && rawMax >= 1
        ? rawMax
        : 1;

  const voteBlancAutorise =
    typeof body.vote_blanc_autorise === "boolean"
      ? body.vote_blanc_autorise
      : true;

  const dateOuverture =
    typeof body.date_ouverture === "string" && body.date_ouverture.trim()
      ? new Date(body.date_ouverture).toISOString()
      : null;
  const dateCloture =
    typeof body.date_cloture === "string" && body.date_cloture.trim()
      ? new Date(body.date_cloture).toISOString()
      : null;

  if (dateOuverture && dateCloture && new Date(dateCloture) <= new Date(dateOuverture)) {
    return {
      error: "La date de clôture doit être postérieure à la date d'ouverture.",
    };
  }

  return {
    data: {
      titre,
      description,
      type_scrutin: typeScrutin,
      max_choix: maxChoix,
      vote_blanc_autorise: voteBlancAutorise,
      date_ouverture: dateOuverture,
      date_cloture: dateCloture,
    },
  };
}
