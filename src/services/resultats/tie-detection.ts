import type { ResultatCandidat, StatutResultat } from "@/types/database";

export interface AnalyseResultatScrutin {
  statut_resultat: StatutResultat;
  max_voix: number;
  vainqueur: ResultatCandidat | null;
  candidats_egalite: ResultatCandidat[];
  candidats_egalite_ids: string[];
}

/**
 * Analyse les résultats d'un scrutin clôturé pour détecter une éventuelle égalité
 * en PREMIÈRE position uniquement.
 *
 * Règles métier 2ACE :
 * - Une égalité en 2e ou 3e position ne déclenche jamais de second tour.
 * - Si un seul candidat obtient le maximum de voix (> 0), il est proclamé vainqueur.
 * - Si plusieurs candidats obtiennent le même maximum de voix (> 0) :
 *   - Tour 1 -> 'egalite_detectee' (aucun vainqueur, second tour à organiser)
 *   - Tour 2 -> 'egalite_persistante' (aucun vainqueur automatique, décision statutaire requise)
 */
export function analyserResultatsScrutin(
  candidats: ResultatCandidat[],
  tour = 1,
): AnalyseResultatScrutin {
  if (!candidats || candidats.length === 0) {
    return {
      statut_resultat: "proclame",
      max_voix: 0,
      vainqueur: null,
      candidats_egalite: [],
      candidats_egalite_ids: [],
    };
  }

  const maxVoix = Math.max(...candidats.map((c) => c.voix));

  if (maxVoix <= 0) {
    return {
      statut_resultat: "proclame",
      max_voix: 0,
      vainqueur: null,
      candidats_egalite: [],
      candidats_egalite_ids: [],
    };
  }

  const enTete = candidats.filter((c) => c.voix === maxVoix);

  if (enTete.length === 1) {
    return {
      statut_resultat: "proclame",
      max_voix: maxVoix,
      vainqueur: enTete[0],
      candidats_egalite: [],
      candidats_egalite_ids: [],
    };
  }

  return {
    statut_resultat: tour >= 2 ? "egalite_persistante" : "egalite_detectee",
    max_voix: maxVoix,
    vainqueur: null,
    candidats_egalite: enTete,
    candidats_egalite_ids: enTete.map((c) => c.candidat_id),
  };
}
