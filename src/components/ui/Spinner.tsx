import React from "react";

export function Spinner({ label = "Chargement..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-8 text-sm text-[#5C6B63]">
      <span
        className="h-5 w-5 animate-spin rounded-full border-2 border-[#145B42] border-t-transparent"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}
