"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  LayoutDashboard,
  Users,
  Vote,
  ClipboardList,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from "lucide-react";
import { ScalePattern } from "@/components/ui/ScalePattern";
import { PageTransition, EASE_OUT } from "@/components/ui/MotionPrimitives";
import type { Administrateur } from "@/types/database";

const navItems = [
  { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/admin/elections", label: "Élections", icon: Vote, exact: false },
  { href: "/admin/membres", label: "Membres", icon: Users, exact: false },
  { href: "/admin/audit", label: "Journal d'audit", icon: ClipboardList, exact: false },
];

export function AdminShell({
  admin,
  children,
}: {
  admin: Administrateur;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen bg-[#F4F6F4] lg:flex">
      {/* Barre latérale vert nuit (#0B2A1E) */}
      <aside className="relative hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col overflow-hidden border-r border-r-[#D5A84B]/30 bg-[#0B2A1E] text-white print:hidden">
        <ScalePattern tone="dark" />

        <div className="relative border-b border-white/10 px-5 py-4">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <Image
              src="/logo-aac-esatic.png"
              alt="Logo 2ACE"
              width={32}
              height={42}
              className="shrink-0 object-contain"
            />
            <span>
              <span className="block text-sm font-bold tracking-tight text-white">
                2ACE
              </span>
              <span className="block text-[11px] font-medium text-[#D5A84B]">
                Administration
              </span>
            </span>
          </Link>
        </div>

        <nav
          className="relative flex-1 space-y-1 p-3"
          aria-label="Navigation administration"
        >
          {navItems.map(({ href, label, icon: Icon, exact }) => {
            const active = isActive(href, exact);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex h-11 items-center gap-3 rounded-[12px] px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? "font-semibold text-white"
                    : "text-white/70 hover:bg-white/6 hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-[12px] border border-[#D5A84B]/40 bg-[#145B42]"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 shrink-0 ${
                    active ? "text-[#D5A84B]" : "text-white/70"
                  }`}
                  strokeWidth={1.75}
                />
                <span className="relative z-10">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="relative border-t border-white/10 p-4 space-y-3">
          <div className="rounded-[12px] border border-white/10 bg-white/5 px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-white">
              {admin.nom_complet}
            </p>
            <p className="truncate text-[11px] text-[#F6EBCF]/80">
              {admin.role === "super_admin" ? "Super administrateur" : "Gestionnaire"}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75 hover:text-[#D5A84B]"
            >
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
              Site public
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-red-300 hover:bg-white/10 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
              Quitter
            </button>
          </div>
        </div>
      </aside>

      {/* En-tête mobile vert nuit */}
      <div className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#D5A84B]/40 bg-[#0B2A1E] px-4 text-white lg:hidden print:hidden">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <Image
            src="/logo-aac-esatic.png"
            alt="Logo 2ACE"
            width={28}
            height={36}
            className="object-contain"
          />
          <span className="text-sm font-bold">2ACE Admin</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[12px] border border-white/15 text-white"
          aria-label="Menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? (
            <X className="h-5 w-5" strokeWidth={1.75} />
          ) : (
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          )}
        </button>
      </div>

      {/* Tiroir mobile */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="overflow-hidden border-b border-[#D5A84B]/30 bg-[#0B2A1E] px-4 py-3 text-white lg:hidden print:hidden"
          >
            <nav className="space-y-1">
              {navItems.map(({ href, label, icon: Icon, exact }) => {
                const active = isActive(href, exact);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex h-11 items-center gap-3 rounded-[12px] px-3 text-sm font-semibold ${
                      active
                        ? "bg-[#145B42] text-white"
                        : "text-white/80 hover:bg-white/10"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[#D5A84B]" strokeWidth={1.75} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-xs text-white/70">{admin.nom_complet}</span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-300"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                Déconnexion
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Zone de contenu claire */}
      <main className="min-w-0 flex-1 px-5 py-6 sm:px-6 lg:px-8">
        <PageTransition key={pathname} className="mx-auto max-w-[1240px]">
          {children}
        </PageTransition>
      </main>
    </div>
  );
}
