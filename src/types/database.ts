export type RoleAdmin = "super_admin" | "gestionnaire";

export type StatutElection =
  | "brouillon"
  | "preparation"
  | "programmee"
  | "ouverte"
  | "cloturee"
  | "publiee"
  | "annulee";

export type TypeScrutin = "uninominal" | "plurinominal" | "referendum";

export type StatutParticipation = "non_emis" | "emis" | "utilise" | "revoque";

export type StatutCredential = "actif" | "utilise" | "revoque" | "expire";

export interface Administrateur {
  id: string;
  nom_complet: string;
  email: string | null;
  role: RoleAdmin;
  actif: boolean;
  created_at: string;
}

export interface Membre {
  id: string;
  reference_membre: string | null;
  nom: string;
  prenoms: string;
  email: string | null;
  telephone: string | null;
  actif: boolean;
  created_at: string;
}

export interface Election {
  id: string;
  titre: string;
  description: string | null;
  statut: StatutElection;
  type_scrutin: TypeScrutin;
  max_choix: number;
  vote_blanc_autorise: boolean;
  date_ouverture: string | null;
  date_cloture: string | null;
  cle_publique_n: string | null;
  cle_publique_e: string | null;
  created_by: string | null;
  created_at: string;
  cloturee_at: string | null;
  publiee_at: string | null;
  motif_reouverture: string | null;
  election_parent_id?: string | null;
  tour?: number;
}

export interface PosteElectoral {
  id: string;
  election_id: string;
  titre: string;
  description: string | null;
  ordre_affichage: number;
  created_at: string;
}

export interface Candidat {
  id: string;
  election_id: string;
  nom: string;
  prenoms: string;
  poste: string | null;
  poste_id: string | null;
  photo_url: string | null;
  presentation: string | null;
  ordre_affichage: number;
  created_at: string;
}

export interface AutorisationVote {
  id: string;
  election_id: string;
  membre_id: string;
  droit_emis: boolean;
  droit_emis_at: string | null;
  statut_participation: StatutParticipation;
  created_at: string;
  membre?: Membre;
}

export interface CredentialEmis {
  id: string;
  election_id: string;
  autorisation_id: string;
  token_hash: string;
  code_court: string;
  statut: StatutCredential;
  emis_at: string;
  expire_at: string | null;
  utilise_at: string | null;
  revoque_at: string | null;
  motif_revocation: string | null;
  remplace_par: string | null;
}

export interface ResultatCandidat {
  candidat_id: string;
  nom: string;
  prenoms: string;
  poste: string | null;
  voix: number;
  pourcentage_exprimes: number;
  pourcentage_bulletins: number;
}

export type StatutResultat =
  | "proclame"
  | "egalite_detectee"
  | "egalite_persistante"
  | "departage_exceptionnel";

export interface ResultatElection {
  id: string;
  election_id: string;
  total_autorises: number;
  total_participants: number;
  taux_participation: number;
  total_bulletins: number;
  suffrages_exprimes: number;
  bulletins_blancs: number;
  bulletins_nuls?: number;
  details_candidats: ResultatCandidat[];
  hash_integrite: string;
  calcule_par: string | null;
  calcule_at: string;
  publie: boolean;
  publie_at: string | null;
  statut_resultat?: StatutResultat;
  candidats_egalite_ids?: string[];
  decision_exceptionnelle?: string | null;
  decision_enregistree_par?: string | null;
  decision_enregistree_at?: string | null;
}

export interface JournalAudit {
  id: string;
  acteur_id: string | null;
  acteur_email: string | null;
  action: string;
  entite: string;
  entite_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}
