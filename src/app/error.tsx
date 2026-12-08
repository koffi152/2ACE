"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6F4] px-4 text-center">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-[#E2E8E4] bg-white p-8">
        <AlertTriangle
          className="mx-auto h-6 w-6 text-red-700"
          strokeWidth={1.75}
        />
        <h1 className="text-lg font-bold text-[#123D2B]">
          Une erreur est survenue
        </h1>
        <p className="text-xs text-[#5C6B63]">
          L'opération n'a pas pu aboutir. Vous pouvez réessayer.
        </p>
        <div className="flex justify-center gap-2 pt-1">
          <Button onClick={reset}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
            Réessayer
          </Button>
          <Link href="/">
            <Button variant="outline">Accueil</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
