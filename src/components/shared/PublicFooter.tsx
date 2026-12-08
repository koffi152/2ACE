"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ShieldCheck } from "lucide-react";
import { ScalePattern } from "@/components/ui/ScalePattern";
import { FadeInSection } from "@/components/ui/MotionPrimitives";

export function PublicFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative overflow-hidden border-t-2 border-t-[#D5A84B] bg-[#0B2A1E] text-white print:hidden">
      <ScalePattern tone="dark" />
      <FadeInSection className="relative mx-auto max-w-[1240px] px-5 py-10 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <Image
              src="/logo-aac-esatic.png"
              alt="Logo officiel 2ACE"
              width={32}
              height={42}
              className="shrink-0 object-contain"
            />
            <div>
              <p className="text-sm font-bold tracking-tight text-white">
                2ACE — Association des Anciens Caïmans de l'ESATIC
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-white/70">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-[#D5A84B]"
                  strokeWidth={1.75}
                />
                Scrutins associatifs anonymes et vérifiables.
              </p>
            </div>
          </div>

          <nav
            aria-label="Pied de page"
            className="flex flex-wrap items-center gap-6 text-xs font-medium text-white/80"
          >
            <Link href="/vote" className="transition-colors hover:text-[#D5A84B]">
              Voter
            </Link>
            <Link
              href="/resultats"
              className="transition-colors hover:text-[#D5A84B]"
            >
              Résultats
            </Link>
            <Link
              href="/admin"
              className="transition-colors hover:text-[#D5A84B]"
            >
              Administration
            </Link>
          </nav>
        </div>

        <div className="mt-7 flex flex-col gap-2 border-t border-white/12 pt-5 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <span>© {year} 2ACE. Tous droits réservés.</span>
          <span className="text-[#F6EBCF]/80">Le Sceau et la Lagune</span>
        </div>
      </FadeInSection>
    </footer>
  );
}
