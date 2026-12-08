"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import {
  QrCode,
  Vote,
  ShieldCheck,
  ChartNoAxesCombined,
  LockKeyhole,
  CheckCircle2,
  ClipboardList,
  ArrowRight,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import { ScalePattern } from "@/components/ui/ScalePattern";
import {
  AnimatedNumber,
  ElectionCountdown,
  FadeInSection,
  EASE_OUT,
} from "@/components/ui/MotionPrimitives";

interface OpenElection {
  id: string;
  titre: string;
  date_cloture: string | null;
}

const PROCESS_STEPS = [
  {
    id: "01",
    icon: QrCode,
    title: "Identification",
    headline: "Sans compte. Sans mot de passe.",
    detail:
      "Accédez au scrutin par votre QR Code individuel ou par code à 6 chiffres envoyé sur votre email de membre.",
    tag: "Domaine Émargement",
  },
  {
    id: "02",
    icon: Vote,
    title: "Sélection",
    headline: "Un bulletin clair, pensé pour le mobile.",
    detail:
      "Consultez les postes, les photos et les présentations des candidats, puis sélectionnez votre choix en un geste.",
    tag: "Interface électeur",
  },
  {
    id: "03",
    icon: LockKeyhole,
    title: "Signature aveugle",
    headline: "Votre identité quitte le bulletin.",
    detail:
      "Votre navigateur aveugle votre jeton (RSA-2048) avant signature : le serveur valide votre droit sans jamais voir votre choix.",
    tag: "Cryptographie locale",
  },
  {
    id: "04",
    icon: ChartNoAxesCombined,
    title: "Scellement & PV",
    headline: "Urne immuable, dépouillement vérifiable.",
    detail:
      "Une fois le scrutin clôturé, le dépouillement est scellé par empreinte SHA-256 et publié sous forme de procès-verbal officiel.",
    tag: "Domaine Urne",
  },
] as const;

export function HomeMotion({
  openElections,
  totalMembers,
  totalElections,
  publishedCount,
  liveVoteQrDataUrl,
}: {
  openElections: OpenElection[];
  totalMembers: number;
  totalElections: number;
  publishedCount: number;
  liveVoteQrDataUrl: string | null;
}) {
  const hasOpen = openElections.length > 0;
  const featured = openElections[0] ?? null;
  const [activeStep, setActiveStep] = useState(0);

  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const watermarkY = useTransform(scrollYProgress, [0, 1], [0, 48]);

  const currentStep = PROCESS_STEPS[activeStep];
  const CurrentIcon = currentStep.icon;

  return (
    <main className="flex-1 bg-white">
      {/* 1. HERO ARCHITECTURAL PLEINE LARGEUR (Vert Nuit + Emblème filigrane + Barre Cockpit) */}
      <section
        ref={heroRef}
        className="bg-lagune relative overflow-hidden border-b-2 border-b-[#D5A84B] text-white"
      >
        <ScalePattern tone="dark" />

        {/* Filets verticaux architecturaux très subtils */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 mx-auto max-w-[1240px] border-x border-white/[0.06]"
        />

        {/* Emblème officiel 2ACE en grand filigrane décentré (parallaxe lente) */}
        <motion.div
          style={{ y: watermarkY }}
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 top-8 hidden opacity-[0.07] select-none lg:block"
        >
          <Image
            src="/logo-aac-esatic.png"
            alt=""
            width={420}
            height={540}
            className="object-contain"
          />
        </motion.div>

        <div className="relative mx-auto max-w-[1240px] px-5 pt-14 pb-10 sm:px-6 lg:pt-20 lg:pb-12">
          {/* Ligne supérieure : identité & statut en direct */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
            className="flex flex-wrap items-center justify-between gap-4 border-b border-white/12 pb-6"
          >
            <div className="flex items-center gap-3">
              <span className="h-[2px] w-7 bg-[#D5A84B]" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#D5A84B]">
                2ACE · Association des Anciens Caïmans de l'ESATIC
              </span>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-white/90">
              <span
                className={`h-2 w-2 rounded-full ${
                  hasOpen ? "bg-[#D5A84B]" : "bg-white/40"
                }`}
              />
              <span>
                {hasOpen
                  ? `${openElections.length} scrutin ouvert`
                  : "Portail prêt · Aucun scrutin ouvert"}
              </span>
            </div>
          </motion.div>

          {/* Titre monumental éditorial */}
          <div className="py-10 lg:py-14">
            <h1 className="max-w-4xl text-[40px] font-extrabold leading-[1.02] tracking-[-0.035em] text-white sm:text-[60px] lg:text-[74px]">
              <span className="block overflow-hidden">
                <motion.span
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.62, delay: 0.1, ease: EASE_OUT }}
                  className="block"
                >
                  La démocratie
                </motion.span>
              </span>
              <span className="block overflow-hidden">
                <motion.span
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.62, delay: 0.19, ease: EASE_OUT }}
                  className="block text-[#F6EBCF]"
                >
                  scellée avec rigueur.
                </motion.span>
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.32, ease: EASE_OUT }}
              className="mt-6 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg"
            >
              Scrutins électroniques anonymes de la 2ACE. Un accès individuel
              vérifié, une urne cryptographiquement séparée.
            </motion.p>
          </div>

          {/* Barre Cockpit inférieure — remplace les cartes génériques */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.38, ease: EASE_OUT }}
            className="grid gap-4 rounded-[20px] border border-white/14 bg-white/[0.06] p-4 backdrop-blur-md lg:grid-cols-12 lg:items-center lg:p-5"
          >
            {/* État de la session active */}
            <div className="min-w-0 lg:col-span-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
                {featured ? "Scrutin en cours" : "Session électorale"}
              </p>
              {featured ? (
                <div className="mt-1 flex flex-wrap items-center gap-2.5">
                  <p className="truncate text-base font-bold text-white">
                    {featured.titre}
                  </p>
                  {featured.date_cloture && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F6EBCF] px-2.5 py-0.5 text-[11px] font-bold text-[#0B2A1E]">
                      <Clock className="h-3 w-3" strokeWidth={2} />
                      <ElectionCountdown dateCloture={featured.date_cloture} />
                    </span>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-sm font-medium text-white/75">
                  En attente d'ouverture officielle par le bureau 2ACE.
                </p>
              )}
            </div>

            {/* 3 compteurs tabulaires réels */}
            <div className="grid grid-cols-3 gap-4 border-y border-white/10 py-3 lg:col-span-4 lg:border-x lg:border-y-0 lg:px-6 lg:py-0">
              <div>
                <p className="tabular-stat text-2xl font-extrabold text-white">
                  <AnimatedNumber value={totalMembers} />
                </p>
                <p className="text-[11px] text-white/65">Membres</p>
              </div>
              <div>
                <p className="tabular-stat text-2xl font-extrabold text-white">
                  <AnimatedNumber value={totalElections} />
                </p>
                <p className="text-[11px] text-white/65">Scrutins</p>
              </div>
              <div>
                <p className="tabular-stat text-2xl font-extrabold text-[#D5A84B]">
                  <AnimatedNumber value={publishedCount} />
                </p>
                <p className="text-[11px] text-white/65">PV publiés</p>
              </div>
            </div>

            {/* Actions principales */}
            <div className="flex flex-wrap gap-2.5 lg:col-span-3 lg:justify-end">
              <Link
                href="/vote"
                className="group inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[12px] bg-white px-5 text-sm font-semibold text-[#0B2A1E]! transition-all hover:-translate-y-[1px] hover:bg-[#EAF2ED] lg:flex-initial"
              >
                <span>Voter</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                />
              </Link>
              <Link
                href="/resultats"
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-white/25 px-4 text-sm font-semibold text-white transition-colors hover:border-[#D5A84B] hover:bg-white/10 lg:flex-initial"
              >
                <span>Résultats</span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. BENTO ÉDITORIAL INTERACTIF (Asymétrique 7/5 — zéro grille répétitive) */}
      <section className="border-b border-[rgba(18,61,43,0.10)] bg-white">
        <div className="mx-auto max-w-[1240px] px-5 py-16 sm:px-6 lg:py-24">
          <FadeInSection className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#145B42]">
                Comment fonctionne le vote
              </p>
              <h2 className="type-h2 mt-1.5 text-[#123D2B]">
                Un protocole pensé pour la confiance.
              </h2>
            </div>
            <Link
              href="/vote"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#145B42] hover:text-[#123D2B]"
            >
              <span>Ouvrir l'espace électeur</span>
              <ArrowUpRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                strokeWidth={1.75}
              />
            </Link>
          </FadeInSection>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Grand module interactif gauche (7 cols) */}
            <FadeInSection className="flex flex-col justify-between rounded-[24px] border border-[rgba(18,61,43,0.10)] bg-[#F4F6F4] p-6 sm:p-8 lg:col-span-7">
              {/* Sélecteur d'étapes cliquable */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PROCESS_STEPS.map((s, idx) => {
                  const active = idx === activeStep;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      className={`relative cursor-pointer rounded-[12px] px-3 py-2.5 text-left transition-colors ${
                        active
                          ? "bg-[#123D2B] text-white"
                          : "bg-white text-[#26332D] hover:bg-[#EAF2ED]"
                      }`}
                    >
                      <span
                        className={`tabular-stat block text-[11px] font-bold ${
                          active ? "text-[#D5A84B]" : "text-[#145B42]"
                        }`}
                      >
                        {s.id}
                      </span>
                      <span className="mt-0.5 block truncate text-xs font-semibold">
                        {s.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Scène animée de l'étape active */}
              <div className="my-8 min-h-[168px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentStep.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: EASE_OUT }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#145B42] border border-[rgba(18,61,43,0.10)]">
                        <CurrentIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {currentStep.tag}
                      </span>
                      <span className="tabular-stat text-4xl font-extrabold text-[#123D2B]/12">
                        {currentStep.id}
                      </span>
                    </div>

                    <h3 className="text-2xl font-bold tracking-tight text-[#123D2B]">
                      {currentStep.headline}
                    </h3>
                    <p className="max-w-lg text-sm leading-relaxed text-[#5B6B62]">
                      {currentStep.detail}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Barre de progression interactive */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[rgba(18,61,43,0.10)]">
                <motion.div
                  className="h-full rounded-full bg-[#145B42]"
                  initial={false}
                  animate={{
                    width: `${((activeStep + 1) / PROCESS_STEPS.length) * 100}%`,
                  }}
                  transition={{ duration: 0.35, ease: EASE_OUT }}
                />
              </div>
            </FadeInSection>

            {/* Colonne droite (5 cols) : 2 blocs contrastés */}
            <div className="flex flex-col gap-6 lg:col-span-5">
              {/* Bloc 1 : Séparation cryptographique (Vert nuit + Or) */}
              <FadeInSection
                delay={0.08}
                className="relative overflow-hidden rounded-[24px] border-t-2 border-t-[#D5A84B] bg-[#0B2A1E] p-6 text-white sm:p-7"
              >
                <ScalePattern tone="dark" />
                <div className="relative space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#D5A84B]">
                      Anonymat prouvé
                    </span>
                    <ShieldCheck
                      className="h-5 w-5 text-[#D5A84B]"
                      strokeWidth={1.75}
                    />
                  </div>
                  <h3 className="text-xl font-bold leading-snug text-white">
                    Émargement et urne mathématiquement dissociés.
                  </h3>

                  {/* Schéma architectural sobre */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                    <div className="rounded-[12px] border border-white/12 bg-white/[0.06] p-3">
                      <p className="font-bold text-[#F6EBCF]">1. Émargement</p>
                      <p className="mt-0.5 text-white/70">
                        Vérifie le membre, jamais le choix.
                      </p>
                    </div>
                    <div className="rounded-[12px] border border-white/12 bg-white/[0.06] p-3">
                      <p className="font-bold text-[#F6EBCF]">2. Urne</p>
                      <p className="mt-0.5 text-white/70">
                        Reçoit le choix, jamais l'identité.
                      </p>
                    </div>
                  </div>
                </div>
              </FadeInSection>

              {/* Bloc 2 : Accès direct ou QR réel si scrutin ouvert */}
              <FadeInSection
                delay={0.14}
                className="flex flex-1 flex-col justify-between rounded-[24px] border border-[rgba(18,61,43,0.10)] bg-[#EAF2ED] p-6 sm:p-7"
              >
                {liveVoteQrDataUrl && featured ? (
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#145B42]">
                        <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                        Scrutin actif
                      </span>
                      <p className="text-base font-bold text-[#123D2B]">
                        Scannez pour ouvrir /vote sur mobile
                      </p>
                    </div>
                    <div className="shrink-0 rounded-[12px] border border-[rgba(18,61,43,0.12)] bg-white p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={liveVoteQrDataUrl}
                        alt="QR Code réel vers l'espace de vote 2ACE"
                        className="h-24 w-24"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#145B42]">
                      <ClipboardList className="h-4 w-4" strokeWidth={1.75} />
                      <span>Transparence totale</span>
                    </div>
                    <p className="text-base font-bold text-[#123D2B]">
                      Résultats scellés et procès-verbal PDF après chaque clôture.
                    </p>
                    <Link
                      href="/resultats"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#145B42] hover:text-[#123D2B]"
                    >
                      <span>Consulter les procès-verbaux</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                    </Link>
                  </div>
                )}
              </FadeInSection>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
