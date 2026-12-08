export interface MembreInput {
  reference_membre?: string | null;
  nom: string;
  prenoms: string;
  email?: string | null;
  telephone?: string | null;
  actif?: boolean;
}

export function normalizeMembreInput(raw: Record<string, unknown>): {
  data?: MembreInput;
  error?: string;
} {
  const nom = typeof raw.nom === "string" ? raw.nom.trim() : "";
  const prenoms = typeof raw.prenoms === "string" ? raw.prenoms.trim() : "";
  const reference =
    typeof raw.reference_membre === "string" && raw.reference_membre.trim()
      ? raw.reference_membre.trim().toUpperCase()
      : null;
  const email =
    typeof raw.email === "string" && raw.email.trim()
      ? raw.email.trim().toLowerCase()
      : null;
  const telephone =
    typeof raw.telephone === "string" && raw.telephone.trim()
      ? raw.telephone.trim()
      : null;

  if (!nom || !prenoms) {
    return { error: "Le nom et les prénoms du membre sont obligatoires." };
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: `Adresse email invalide : ${email}` };
  }

  return {
    data: {
      reference_membre: reference,
      nom,
      prenoms,
      email,
      telephone,
      actif: typeof raw.actif === "boolean" ? raw.actif : true,
    },
  };
}

/**
 * Parse un fichier CSV simple (séparateur `,` ou `;`, avec en-têtes :
 * reference_membre, nom, prenoms, email, telephone).
 */
export function parseMembresCsv(csvText: string): {
  rows: MembreInput[];
  errors: Array<{ ligne: number; message: string }>;
} {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      rows: [],
      errors: [
        {
          ligne: 1,
          message:
            "Le fichier CSV doit contenir une ligne d'en-tête et au moins un membre.",
        },
      ],
    };
  }

  const separator = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0]
    .split(separator)
    .map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase());

  const idxRef = headers.findIndex((h) =>
    ["reference_membre", "reference", "ref", "matricule"].includes(h),
  );
  const idxNom = headers.findIndex((h) => h === "nom");
  const idxPrenoms = headers.findIndex((h) =>
    ["prenoms", "prenom", "prénoms", "prénom"].includes(h),
  );
  const idxEmail = headers.findIndex((h) => ["email", "mail", "e-mail"].includes(h));
  const idxTel = headers.findIndex((h) =>
    ["telephone", "téléphone", "tel", "phone"].includes(h),
  );

  if (idxNom === -1 || idxPrenoms === -1) {
    return {
      rows: [],
      errors: [
        {
          ligne: 1,
          message:
            "Les colonnes 'nom' et 'prenoms' sont obligatoires dans l'en-tête CSV.",
        },
      ],
    };
  }

  const rows: MembreInput[] = [];
  const errors: Array<{ ligne: number; message: string }> = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]
      .split(separator)
      .map((c) => c.trim().replace(/^"|"$/g, ""));

    const parsed = normalizeMembreInput({
      reference_membre: idxRef >= 0 ? cols[idxRef] : null,
      nom: cols[idxNom] ?? "",
      prenoms: cols[idxPrenoms] ?? "",
      email: idxEmail >= 0 ? cols[idxEmail] : null,
      telephone: idxTel >= 0 ? cols[idxTel] : null,
    });

    if (parsed.error || !parsed.data) {
      errors.push({ ligne: i + 1, message: parsed.error ?? "Ligne invalide." });
    } else {
      rows.push(parsed.data);
    }
  }

  return { rows, errors };
}
