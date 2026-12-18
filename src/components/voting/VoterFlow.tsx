"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, User, ChevronDown, AlertCircle } from "lucide-react";
import {
  prepareBlindedBallot,
  unblindSignature,
} from "@/lib/crypto/blind-client";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EASE_OUT } from "@/components/ui/MotionPrimitives";

interface VoterElection {
  id: string;
  titre: string;
  description: string | null;
  type_scrutin: string;
  max_choix: number;
  vote_blanc_autorise: boolean;
  date_cloture: string | null;
  cle_publique_n: string;
  cle_publique_e: string;
}

interface VoterCandidat {
  id: string;
  nom: string;
  prenoms: string;
  poste: string | null;
  photo_url?: string | null;
  presentation: string | null;
}

function formatCloture(iso: string): string {
  const d = new Date(iso);
  const jour = d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const heure = d
    .toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    .replace(":", " h ");
  return `${jour} à ${heure}`;
}

const stepMotion = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.28, ease: EASE_OUT },
};

function RadioMark({ checked, square }: { checked: boolean; square: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center border-2 transition-colors duration-150 ${
        square ? "rounded-[5px]" : "rounded-full"
      } ${checked ? "border-[#145B42] bg-[#145B42] text-white" : "border-[#B5C1BA] bg-white"}`}
    >
      <AnimatePresence>
        {checked && (
          <motion.span
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

type Step = "loading" | "error" | "select" | "review" | "submitting" | "done";

export function VoterFlow({ token }: { token: string }) {
  const [step, setStep] = useState<Step>("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [election, setElection] = useState<VoterElection | null>(null);
  const [candidats, setCandidats] = useState<VoterCandidat[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [estBlanc, setEstBlanc] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receiptTime, setReceiptTime] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function verify() {
      try {
        const res = await fetch("/api/vote/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (!active) return;

        if (!res.ok) {
          setErrorMsg(data.error || "Accès impossible.");
          setStep("error");
          return;
        }

        setElection(data.election);
        setCandidats(data.candidats || []);
        setStep("select");
      } catch {
        if (!active) return;
        setErrorMsg("Erreur réseau.");
        setStep("error");
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [token]);

  function toggleCandidat(id: string) {
    if (!election) return;
    setEstBlanc(false);
    setSubmitError(null);

    if (election.max_choix === 1) {
      setSelectedIds([id]);
      return;
    }

    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= election.max_choix) return prev;
      return [...prev, id];
    });
  }

  function selectVoteBlanc() {
    setSelectedIds([]);
    setEstBlanc(true);
    setSubmitError(null);
  }

  async function confirmAndSubmitVote() {
    if (!election) return;
    setSubmitError(null);
    setStep("submitting");

    try {
      const prep = await prepareBlindedBallot(
        election.id,
        election.cle_publique_n,
        election.cle_publique_e,
      );

      const signRes = await fetch("/api/vote/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          blinded_message: prep.blindedMessageHex,
        }),
      });
      const signData = await signRes.json();

      if (!signRes.ok) {
        setSubmitError(signData.error || "Droit de vote refusé.");
        setStep("review");
        return;
      }

      const unblindedSig = unblindSignature(
        signData.blinded_signature,
        prep.blindingFactorHex,
        election.cle_publique_n,
      );

      const castRes = await fetch("/api/vote/cast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          election_id: election.id,
          ballot_token: prep.ballotToken,
          signature: unblindedSig,
          candidat_ids: estBlanc ? [] : selectedIds,
          est_blanc: estBlanc,
        }),
      });
      const castData = await castRes.json();

      if (!castRes.ok) {
        setSubmitError(castData.error || "Erreur d'enregistrement.");
        setStep("review");
        return;
      }

      // Confirmation affichée UNIQUEMENT après succès réel confirmé par le serveur
      setReceiptTime(castData.horodatage || new Date().toISOString());
      setStep("done");
    } catch {
      setSubmitError("Erreur technique lors du vote.");
      setStep("review");
    }
  }

  if (step === "loading") {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-8 w-2/3 animate-pulse rounded bg-[#EEF2EF]" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-[#EEF2EF]" />
        <div className="mt-8 h-20 w-full animate-pulse rounded bg-[#F4F6F4]" />
        <div className="h-20 w-full animate-pulse rounded bg-[#F4F6F4]" />
      </div>
    );
  }

  if (step === "error") {
    return (
      <motion.div {...stepMotion} role="alert" aria-live="polite" className="max-w-md">
        <AlertCircle className="h-7 w-7 text-[#A15C07]" strokeWidth={1.75} />
        <h1 className="mt-4 text-2xl font-bold text-[#123D2B]">
          Ce lien ne permet pas de voter
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[#4A5A52]">{errorMsg}</p>
        <Link
          href="/vote"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#145B42] underline-offset-4 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Accéder au vote avec mon email
        </Link>
      </motion.div>
    );
  }

  if (step === "done" && election) {
    return (
      <motion.div {...stepMotion} aria-live="polite" className="max-w-md">
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.4, ease: EASE_OUT, delay: 0.05 }}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#145B42] text-white"
        >
          <Check className="h-6 w-6" strokeWidth={2.5} />
        </motion.span>
        <h1 className="mt-5 text-2xl font-bold text-[#123D2B] sm:text-3xl">
          Merci, votre vote est enregistré
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[#4A5A52]">
          {election.titre}
          {receiptTime && (
            <>
              {" · "}
              {new Date(receiptTime).toLocaleString("fr-FR", {
                day: "numeric",
                month: "long",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </>
          )}
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-[#4A5A52]">
          Les résultats seront publiés après la clôture du vote.
        </p>
        <Link
          href="/resultats"
          className="mt-6 inline-flex text-sm font-semibold text-[#145B42] underline-offset-4 hover:underline"
        >
          Voir les résultats publiés
        </Link>
      </motion.div>
    );
  }

  if (!election) return null;

  const multiple = election.max_choix > 1;
  const selectedCandidats = candidats.filter((c) => selectedIds.includes(c.id));
  const canProceed = estBlanc || selectedIds.length >= 1;

  const consigne = multiple
    ? `Choisissez jusqu'à ${election.max_choix} candidats.`
    : "Choisissez un candidat.";

  return (
    <AnimatePresence mode="wait">
      {step === "select" && (
        <motion.div key="select" {...stepMotion}>
          <h1 className="text-2xl font-bold leading-tight text-[#123D2B] sm:text-3xl">
            {election.titre}
          </h1>
          <p className="mt-2 text-[15px] text-[#4A5A52]">
            {consigne}
            {election.date_cloture &&
              ` Vote ouvert jusqu'au ${formatCloture(election.date_cloture)}.`}
          </p>
          {election.description && (
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-[#4A5A52]">
              {election.description}
            </p>
          )}

          <fieldset className="mt-8">
            <legend className="sr-only">{consigne}</legend>
            <ul className="divide-y divide-[#E3E9E5] border-y border-[#E3E9E5]">
              {candidats.map((c) => {
                const checked = selectedIds.includes(c.id);
                const expanded = expandedId === c.id;
                const limitReached =
                  multiple && !checked && selectedIds.length >= election.max_choix;
                return (
                  <li
                    key={c.id}
                    className={`transition-colors duration-150 ${checked ? "bg-[#EAF2ED]" : ""}`}
                  >
                    <button
                      type="button"
                      role={multiple ? "checkbox" : "radio"}
                      aria-checked={checked}
                      disabled={limitReached}
                      onClick={() => toggleCandidat(c.id)}
                      className="flex w-full cursor-pointer items-center gap-4 px-3 py-4 text-left disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
                    >
                      <RadioMark checked={checked} square={multiple} />
                      {c.photo_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={c.photo_url}
                          alt=""
                          className="h-14 w-14 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#F1F4F2] text-[#8A978F]">
                          <User className="h-6 w-6" strokeWidth={1.5} />
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block text-base font-semibold text-[#123D2B] sm:text-[17px]">
                          {c.nom} {c.prenoms}
                        </span>
                        {c.poste && (
                          <span className="mt-0.5 block text-sm text-[#5B6B62]">
                            {c.poste}
                          </span>
                        )}
                      </span>
                    </button>

                    {c.presentation && (
                      <div className="pb-3 pl-[86px] pr-4 sm:pl-[90px]">
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : c.id)}
                          aria-expanded={expanded}
                          className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-[#145B42]"
                        >
                          {expanded ? "Masquer" : "Lire la présentation"}
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
                            strokeWidth={1.75}
                          />
                        </button>
                        <AnimatePresence initial={false}>
                          {expanded && (
                            <motion.p
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.22, ease: EASE_OUT }}
                              className="overflow-hidden whitespace-pre-line pt-2 text-sm leading-relaxed text-[#4A5A52]"
                            >
                              {c.presentation}
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </li>
                );
              })}

              {election.vote_blanc_autorise && (
                <li className={`transition-colors duration-150 ${estBlanc ? "bg-[#EAF2ED]" : ""}`}>
                  <button
                    type="button"
                    role={multiple ? "checkbox" : "radio"}
                    aria-checked={estBlanc}
                    onClick={selectVoteBlanc}
                    className="flex w-full cursor-pointer items-center gap-4 px-3 py-4 text-left sm:px-4"
                  >
                    <RadioMark checked={estBlanc} square={false} />
                    <span>
                      <span className="block text-base font-semibold text-[#123D2B]">
                        Vote blanc
                      </span>
                      <span className="mt-0.5 block text-sm text-[#5B6B62]">
                        Je participe sans choisir de candidat.
                      </span>
                    </span>
                  </button>
                </li>
              )}
            </ul>
          </fieldset>

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E3E9E5] bg-white p-4 sm:static sm:mt-8 sm:border-0 sm:p-0">
            <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
              <span className="text-sm text-[#5B6B62] tabular-nums sm:hidden">
                {estBlanc
                  ? "Vote blanc"
                  : multiple
                    ? `${selectedIds.length} / ${election.max_choix}`
                    : selectedIds.length
                      ? "1 choix"
                      : "Aucun choix"}
              </span>
              <Button
                size="lg"
                disabled={!canProceed}
                onClick={() => setStep("review")}
                className="min-w-[160px]"
              >
                Continuer
              </Button>
            </div>
          </div>
        </motion.div>
      )}

      {(step === "review" || step === "submitting") && (
        <motion.div key="review" {...stepMotion} className="max-w-md">
          <h1 className="text-2xl font-bold leading-tight text-[#123D2B] sm:text-3xl">
            Vérifiez votre choix
          </h1>
          <p className="mt-2 text-[15px] text-[#4A5A52]">{election.titre}</p>

          {submitError && (
            <div className="mt-5">
              <Alert variant="error">{submitError}</Alert>
            </div>
          )}

          <div className="mt-6 border-l-[3px] border-[#145B42] py-1 pl-4">
            {estBlanc ? (
              <p className="text-lg font-semibold text-[#123D2B]">Vote blanc</p>
            ) : (
              <ul className="space-y-2">
                {selectedCandidats.map((c) => (
                  <li key={c.id}>
                    <span className="block text-lg font-semibold text-[#123D2B]">
                      {c.nom} {c.prenoms}
                    </span>
                    {c.poste && (
                      <span className="block text-sm text-[#5B6B62]">{c.poste}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="mt-6 text-[15px] leading-relaxed text-[#4A5A52]">
            Une fois validé, votre vote ne pourra plus être modifié. Il est
            enregistré séparément de votre identité.
          </p>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
            <Button
              variant="ghost"
              size="lg"
              disabled={step === "submitting"}
              onClick={() => setStep("select")}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              Modifier
            </Button>
            <Button
              size="lg"
              loading={step === "submitting"}
              onClick={confirmAndSubmitVote}
              className="sm:min-w-[200px]"
            >
              {step === "submitting" ? "Enregistrement…" : "Valider mon vote"}
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
