"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useScroll,
  useMotionValueEvent,
} from "motion/react";
import { Menu, X, LockKeyhole } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { EASE_OUT } from "@/components/ui/MotionPrimitives";

const links = [
  { href: "/vote", label: "Voter" },
  { href: "/resultats", label: "Résultats" },
];

export function PublicHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 12);
  });

  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
      className={`sticky top-0 z-40 border-b transition-all duration-300 print:hidden ${
        scrolled
          ? "border-[rgba(18,61,43,0.12)] bg-white/92 shadow-[0_6px_24px_-14px_rgba(11,42,30,0.16)] backdrop-blur-md"
          : "border-[rgba(18,61,43,0.08)] bg-white"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-6">
        <BrandLogo />

        <nav
          aria-label="Navigation principale"
          className="hidden items-center gap-7 sm:flex"
        >
          {links.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative py-1 text-sm font-medium transition-colors ${
                  active
                    ? "font-semibold text-[#123D2B]"
                    : "text-[#5B6B62] hover:text-[#123D2B]"
                }`}
              >
                {item.label}
                <span
                  className={`absolute inset-x-0 -bottom-[19px] h-[2px] origin-left bg-[#D5A84B] transition-transform duration-200 ${
                    active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                  }`}
                />
              </Link>
            );
          })}

          <Link
            href="/admin"
            className="inline-flex h-9 items-center gap-1.5 rounded-[12px] border border-[rgba(18,61,43,0.16)] bg-white px-3.5 text-xs font-semibold text-[#123D2B] transition-all duration-150 hover:-translate-y-[1px] hover:border-[#145B42] hover:bg-[#EAF2ED]/70"
          >
            <LockKeyhole
              className="h-3.5 w-3.5 text-[#145B42]"
              strokeWidth={1.75}
            />
            <span>Administration</span>
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[12px] border border-[rgba(18,61,43,0.14)] text-[#123D2B] sm:hidden"
          aria-label="Menu de navigation"
          aria-expanded={open}
        >
          {open ? (
            <X className="h-5 w-5" strokeWidth={1.75} />
          ) : (
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          )}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="overflow-hidden border-t border-[rgba(18,61,43,0.10)] bg-white px-5 py-3 sm:hidden"
          >
            <div className="flex flex-col gap-1">
              {links.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex h-11 items-center rounded-[12px] px-3 text-sm font-medium text-[#26332D] hover:bg-[#F4F6F4]"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="mt-1 flex h-11 items-center gap-2 rounded-[12px] border border-[rgba(18,61,43,0.14)] px-3 text-sm font-semibold text-[#123D2B] hover:bg-[#EAF2ED]/60"
              >
                <LockKeyhole
                  className="h-4 w-4 text-[#145B42]"
                  strokeWidth={1.75}
                />
                Administration
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
