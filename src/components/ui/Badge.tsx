import React from "react";

type BadgeVariant = "neutral" | "success" | "warning" | "danger" | "gold" | "info";

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const styles: Record<BadgeVariant, string> = {
  neutral: "bg-[#F4F6F4] text-[#5C6B63] border-[#E2E8E4]",
  success: "bg-[#EAF2ED] text-[#145B42] border-[#c8dfd1]",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-red-50 text-red-700 border-red-200",
  gold: "bg-[#fbf5e6] text-[#8a681f] border-[#ecd59d]",
  info: "bg-sky-50 text-sky-800 border-sky-200",
};

export function Badge({
  variant = "neutral",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function statutElectionBadgeVariant(statut: string): BadgeVariant {
  switch (statut) {
    case "ouverte":
      return "success";
    case "preparation":
    case "programmee":
      return "gold";
    case "cloturee":
      return "info";
    case "publiee":
      return "success";
    case "annulee":
      return "danger";
    default:
      return "neutral";
  }
}

export function statutElectionLabel(statut: string): string {
  switch (statut) {
    case "brouillon":
      return "Brouillon";
    case "preparation":
    case "programmee":
      return "Programmée";
    case "ouverte":
      return "Ouverte";
    case "cloturee":
      return "Clôturée";
    case "publiee":
      return "Résultats publiés";
    case "annulee":
      return "Annulée";
    default:
      return statut;
  }
}
