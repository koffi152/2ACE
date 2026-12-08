import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6F4] px-4 text-center">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-[#E2E8E4] border-t-2 border-t-[#D5A84B] bg-white p-8">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <p className="text-5xl font-bold text-[#145B42]">404</p>
        <h1 className="text-lg font-bold text-[#123D2B]">Page introuvable</h1>
        <p className="text-xs text-[#5C6B63]">
          Cette ressource n'existe pas ou n'est plus disponible.
        </p>
        <Link href="/" className="inline-block pt-1">
          <Button>
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Retour à l'accueil
          </Button>
        </Link>
      </div>
    </main>
  );
}
