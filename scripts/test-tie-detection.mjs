import assert from "assert";

function analyserResultatsScrutin(candidats, tour = 1) {
  if (!candidats || candidats.length === 0) {
    return { statut_resultat: "proclame", vainqueur: null, candidats_egalite_ids: [] };
  }
  const maxVoix = Math.max(...candidats.map((c) => c.voix));
  if (maxVoix <= 0) {
    return { statut_resultat: "proclame", vainqueur: null, candidats_egalite_ids: [] };
  }
  const enTete = candidats.filter((c) => c.voix === maxVoix);
  if (enTete.length === 1) {
    return { statut_resultat: "proclame", vainqueur: enTete[0], candidats_egalite_ids: [] };
  }
  return {
    statut_resultat: tour >= 2 ? "egalite_persistante" : "egalite_detectee",
    vainqueur: null,
    candidats_egalite_ids: enTete.map((c) => c.candidat_id),
  };
}

// 1. Scénario normal (vainqueur unique au 1er tour)
const r1 = analyserResultatsScrutin([
  { candidat_id: "A", voix: 50 },
  { candidat_id: "B", voix: 30 },
  { candidat_id: "C", voix: 20 },
], 1);
assert.strictEqual(r1.statut_resultat, "proclame");
assert.strictEqual(r1.vainqueur.candidat_id, "A");

// 2. Égalité en 2e position uniquement -> PAS de second tour
const r2 = analyserResultatsScrutin([
  { candidat_id: "A", voix: 50 },
  { candidat_id: "B", voix: 25 },
  { candidat_id: "C", voix: 25 },
], 1);
assert.strictEqual(r2.statut_resultat, "proclame");
assert.strictEqual(r2.vainqueur.candidat_id, "A");

// 3. Égalité en 1re position (45 / 45 / 20) -> Tour 1 : egalite_detectee, A et B qualifiés
const r3 = analyserResultatsScrutin([
  { candidat_id: "A", voix: 45 },
  { candidat_id: "B", voix: 45 },
  { candidat_id: "C", voix: 20 },
], 1);
assert.strictEqual(r3.statut_resultat, "egalite_detectee");
assert.strictEqual(r3.vainqueur, null);
assert.deepStrictEqual(r3.candidats_egalite_ids, ["A", "B"]);

// 4. Égalité persistante au 2e tour -> egalite_persistante, aucun vainqueur
const r4 = analyserResultatsScrutin([
  { candidat_id: "A", voix: 48 },
  { candidat_id: "B", voix: 48 },
], 2);
assert.strictEqual(r4.statut_resultat, "egalite_persistante");
assert.strictEqual(r4.vainqueur, null);
assert.deepStrictEqual(r4.candidats_egalite_ids, ["A", "B"]);

// 5. Vainqueur au 2e tour -> proclame
const r5 = analyserResultatsScrutin([
  { candidat_id: "A", voix: 52 },
  { candidat_id: "B", voix: 44 },
], 2);
assert.strictEqual(r5.statut_resultat, "proclame");
assert.strictEqual(r5.vainqueur.candidat_id, "A");

console.log("OK : Tous les scénarios de gestion des égalités (normal, 2e place, 1re place, persistante, 2e tour) ont réussi.");
