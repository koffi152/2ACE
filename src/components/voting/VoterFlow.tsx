"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ShieldCheck,
  AlertTriangle,
  LockKeyhole,
  ArrowRight,
  ArrowLeft,
  Check,
  User,
  ChevronDown,
} from "lucide-react";
import {
  prepareBlindedBallot,
  unblindSignature,
} from "@/lib/crypto/blind-client";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Alert } from "@/components/ui/Alert";
import { Skeleton } from "@/components/ui/Skeleton";
import { ConfirmationSeal, EASE_OUT } from "@/components/ui/MotionPrimitives";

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
      <Card>
        <CardContent className="space-y-4 p-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (step === "error") {
    return (
      <Card>
        <CardContent
          role="alert"
          aria-live="polite"
          className="space-y-5 p-8 text-center"
        >
          <AlertTriangle
            className="mx-auto h-7 w-7 text-[#A15C07]"
            strokeWidth={1.75}
          />
          <div>
            <h1 className="text-xl font-bold text-[#123D2B]">Accès refusé</h1>
            <p className="mt-1.5 text-sm text-[#5B6B62]">{errorMsg}</p>
          </div>
          <div className="flex justify-center gap-3">
            <Link href="/resultats">
              <Button variant="outline">Résultats</Button>
            </Link>
            <Link href="/">
              <Button>Accueil</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (step === "done" && election) {
    return (
      <Card className="border-[rgba(20,91,66,0.25)]">
        <CardContent
          aria-live="polite"
          className="space-y-6 p-8 text-center"
        >
          <ConfirmationSeal />
          <div>
            <h1 className="text-2xl font-bold text-[#123D2B]">
              Votre vote a été enregistré
            </h1>
            <p className="mt-1.5 text-sm font-medium text-[#5B6B62]">
              {election.titre}
            </p>
            {receiptTime && (
              <p className="tabular-stat mt-2 text-xs text-[#5B6B62]">
                {new Date(receiptTime).toLocaleString("fr-FR")} · Bulletin
                anonyme scellé
              </p>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Link href="/resultats">
              <Button variant="outline">Résultats</Button>
            </Link>
            <Link href="/">
              <Button>Retour à l'accueil</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!election) return null;

  const selectedCandidats = candidats.filter((c) => selectedIds.includes(c.id));
  const canProceed = estBlanc || selectedIds.length >= 1;
  const hasSelection = estBlanc || selectedIds.length > 0;
  const progressWidth = step === "select" ? "66%" : "92%";

  return (
    <div className="space-y-5 pb-24 sm:pb-6">
      {/* En-tête sobre + barre de progression fine */}
      <Card>
        <CardContent className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#145B42]">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
              Vote anonyme · Signature aveugle RSA-2048
            </span>
            <span className="tabular-stat font-semibold text-[#5B6B62]">
              Étape {step === "select" ? "2" : "3"} / 4
            </span>
          </div>
          <h1 className="text-xl font-bold text-[#123D2B] sm:text-2xl">
            {election.titre}
          </h1>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAF2ED]">
            <motion.div
              className="h-full rounded-full bg-[#145B42]"
              initial={false}
              animate={{ width: progressWidth }}
              transition={{ duration: 0.32, ease: EASE_OUT }}
            />
          </div>
        </CardContent>
      </Card>

      <AnimatePresence mode="wait">
        {step === "select" && (
          <motion.div
            key="step-select"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
            className="space-y-3"
          >
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#5B6B62]">
              {election.max_choix === 1
                ? "Sélectionnez un candidat"
                : `Sélectionnez jusqu'à ${election.max_choix} candidats`}
            </p>

            <div className="grid gap-3">
              {candidats.map((c) => {
                const checked = selectedIds.includes(c.id);
                const expanded = expandedId === c.id;
                return (
                  <div
                    key={c.id}
                    className={`rounded-[20px] border transition-all duration-200 ${
                      checked
                        ? "border-2 border-[#145B42] bg-[#EAF2ED]/75"
                        : hasSelection
                          ? "border-[rgba(18,61,43,0.10)] bg-white opacity-80 hover:opacity-100"
                          : "border-[rgba(18,61,43,0.12)] bg-white hover:border-[#145B42]/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCandidat(c.id)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {c.photo_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={c.photo_url}
                            alt={`${c.nom} ${c.prenoms}`}
                            className="h-14 w-14 shrink-0 rounded-[12px] border border-[rgba(18,61,43,0.12)] object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] bg-[#F4F6F4] text-[#5B6B62]">
                            <User className="h-5 w-5" strokeWidth={1.75} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-base font-bold text-[#123D2B]">
                            {c.nom} {c.prenoms}
                          </p>
                          {c.poste && (
                            <p className="text-xs font-semibold text-[#145B42]">
                              {c.poste}
                            </p>
                          )}
                        </div>
                      </div>

                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all ${
                          checked
                            ? "border-[#145B42] bg-[#145B42] text-white"
                            : "border-[rgba(18,61,43,0.25)] bg-white"
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                      </span>
                    </button>

                    {c.presentation && (
                      <div className="border-t border-[rgba(18,61,43,0.08)] px-4 py-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(expanded ? null : c.id)
                          }
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#145B42]"
                          aria-expanded={expanded}
                        >
                          <span>{expanded ? "Masquer la présentation" : "Voir la présentation"}</span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform duration-200 ${
                              expanded ? "rotate-180" : ""
                            }`}
                            strokeWidth={1.75}
                          />
                        </button>
                        {expanded && (
                          <p className="mt-2 pb-1 text-sm leading-relaxed text-[#5B6B62] whitespace-pre-line">
                            {c.presentation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {election.vote_blanc_autorise && (
                <button
                  type="button"
                  onClick={selectVoteBlanc}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-[20px] border border-dashed p-4 text-left transition-all ${
                    estBlanc
                      ? "border-2 border-[#145B42] bg-[#EAF2ED]/75"
                      : "border-[rgba(18,61,43,0.22)] bg-white/80 hover:border-[#145B42]"
                  }`}
                >
                  <span className="text-sm font-bold text-[#123D2B]">
                    Bulletin blanc
                  </span>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                      estBlanc
                        ? "border-[#145B42] bg-[#145B42] text-white"
                        : "border-[rgba(18,61,43,0.25)] bg-white"
                    }`}
                  >
                    {estBlanc && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                  </span>
                </button>
              )}
            </div>

            {/* Action principale ancrée en bas sur mobile */}
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[rgba(18,61,43,0.12)] bg-white/95 p-4 backdrop-blur-md sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:pt-3 sm:backdrop-blur-none">
              <div className="mx-auto flex max-w-3xl justify-end">
                <Button
                  size="lg"
                  disabled={!canProceed}
                  onClick={() => setStep("review")}
                  className="w-full sm:w-auto"
                >
                  Vérifier mon bulletin
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {(step === "review" || step === "submitting") && (
          <motion.div
            key="step-review"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
          >
            <Card>
              <CardContent className="space-y-5 p-6">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#145B42]">
                    Vérification avant validation
                  </p>
                  <h2 className="text-lg font-bold text-[#123D2B]">
                    Confirmez votre bulletin définitif
                  </h2>
                </div>

                {submitError && <Alert variant="error">{submitError}</Alert>}

                <div className="rounded-[12px] border border-[rgba(20,91,66,0.25)] bg-[#EAF2ED]/60 p-4">
                  {estBlanc ? (
                    <p className="text-base font-bold text-[#123D2B]">
                      Bulletin blanc
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {selectedCandidats.map((c) => (
                        <li
                          key={c.id}
                          className="text-base font-bold text-[#123D2B]"
                        >
                          {c.nom} {c.prenoms}
                          {c.poste ? ` — ${c.poste}` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-[#5B6B62]">
                  Une fois confirmé, votre vote est définitivement enregistré de
                  manière anonyme et votre accès ne pourra plus être réutilisé.
                </p>

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                  <Button
                    variant="outline"
                    disabled={step === "submitting"}
                    onClick={() => setStep("select")}
                  >
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                    Modifier mon choix
                  </Button>
                  <Button
                    size="lg"
                    loading={step === "submitting"}
                    onClick={confirmAndSubmitVote}
                    className="min-w-[220px]"
                  >
                    <LockKeyhole className="h-4 w-4" strokeWidth={1.75} />
                    Confirmer mon vote
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
