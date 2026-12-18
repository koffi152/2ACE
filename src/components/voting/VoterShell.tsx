import Image from "next/image";
import Link from "next/link";

/**
 * Cadre minimal des pages électeur : pas de menu, pas de lien d'administration,
 * rien qui détourne l'électeur de son vote.
 */
export function VoterShell({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  const width = wide ? "max-w-3xl" : "max-w-2xl";
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-[#E3E9E5] print:hidden">
        <div className={`mx-auto flex h-16 w-full ${width} items-center px-5`}>
          <Link
            href="/"
            aria-label="Accueil 2ACE"
            className="inline-flex items-center gap-3"
          >
            <Image
              src="/logo-aac-esatic.png"
              alt="Logo 2ACE"
              width={28}
              height={37}
              priority
              className="shrink-0 object-contain"
            />
            <span className="leading-tight">
              <span className="block text-sm font-bold text-[#123D2B]">2ACE</span>
              <span className="block text-xs text-[#5B6B62]">Comité électoral</span>
            </span>
          </Link>
        </div>
      </header>

      <main className={`mx-auto w-full ${width} flex-1 px-5 pb-28 pt-10 sm:pb-16 sm:pt-14 print:p-0`}>
        {children}
      </main>

      <footer className="border-t border-[#E3E9E5] print:hidden">
        <p className={`mx-auto w-full ${width} px-5 py-6 text-xs text-[#7A8981]`}>
          Association des Anciens Caïmans de l&apos;ESATIC
        </p>
      </footer>
    </div>
  );
}
