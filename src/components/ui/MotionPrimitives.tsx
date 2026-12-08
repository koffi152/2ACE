"use client";

import React, { useEffect, useState } from "react";
import {
  motion,
  MotionConfig,
  useMotionValue,
  animate,
} from "motion/react";

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
export const EASE_STANDARD = [0.4, 0, 0.2, 1] as const;

export function MotionRoot({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.32, ease: EASE_OUT }}
    >
      {children}
    </MotionConfig>
  );
}

export function PageTransition({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EASE_IN_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function FadeInSection({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.56, delay, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function HoverCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`card-interactive rounded-[20px] border border-[rgba(18,61,43,0.10)] bg-white shadow-[0_2px_10px_-2px_rgba(18,61,43,0.05)] ${className}`}
    >
      {children}
    </div>
  );
}

export function AnimatedNumber({
  value,
  suffix = "",
  decimals = 0,
}: {
  value: number;
  suffix?: string;
  decimals?: number;
}) {
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState("0");

  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 1.0,
      ease: EASE_OUT,
      onUpdate(latest) {
        setDisplay(
          decimals > 0 ? latest.toFixed(decimals) : Math.round(latest).toString(),
        );
      },
    });
    return () => controls.stop();
  }, [value, decimals, mv]);

  return (
    <span className="tabular-stat">
      {display}
      {suffix}
    </span>
  );
}

/**
 * Compte à rebours lisible pour une élection ouverte (aucune donnée fictive).
 */
export function ElectionCountdown({ dateCloture }: { dateCloture: string }) {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    function update() {
      const diff = new Date(dateCloture).getTime() - Date.now();
      if (diff <= 0) {
        setLabel("Clôture imminente");
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      if (days > 0) {
        setLabel(`${days} j ${hours} h restantes`);
      } else if (hours > 0) {
        setLabel(`${hours} h ${mins} min restantes`);
      } else {
        setLabel(`${mins} min restantes`);
      }
    }
    update();
    const id = setInterval(update, 30_000);
    return () => clearInterval(id);
  }, [dateCloture]);

  if (!label) return null;
  return <span className="tabular-stat">{label}</span>;
}

/**
 * Sceau de confirmation solennelle (700 ms, ressort léger, aucun confetti).
 * Déclenché UNIQUEMENT après confirmation réelle du serveur.
 */
export function ConfirmationSeal() {
  return (
    <motion.div
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#145B42] text-white"
    >
      <svg
        className="h-20 w-20 absolute inset-0"
        viewBox="0 0 80 80"
        fill="none"
        aria-hidden="true"
      >
        <motion.circle
          cx="40"
          cy="40"
          r="37"
          stroke="#D5A84B"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
        />
      </svg>
      <svg
        className="h-9 w-9"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
      >
        <motion.path
          d="M9 18.5L15.5 25L27.5 12"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.45, delay: 0.18, ease: EASE_OUT }}
        />
      </svg>
    </motion.div>
  );
}
