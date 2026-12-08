import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  href?: string;
  subtitle?: string;
  compact?: boolean;
}

export function BrandLogo({
  href = "/",
  subtitle = "Anciens Caïmans de l'ESATIC",
  compact = false,
}: BrandLogoProps) {
  const content = (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      <Image
        src="/logo-aac-esatic.png"
        alt="Logo officiel 2ACE — Association des Anciens Caïmans de l'ESATIC"
        width={compact ? 30 : 36}
        height={compact ? 40 : 48}
        priority
        className="shrink-0 object-contain"
      />
      <span className="flex flex-col min-w-0">
        <span
          className={`font-bold tracking-tight text-[#123D2B] leading-none ${
            compact ? "text-sm" : "text-base"
          }`}
        >
          2ACE
        </span>
        <span className="mt-0.5 truncate text-[11px] font-medium text-[#5C6B63]">
          {subtitle}
        </span>
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} aria-label="Accueil 2ACE" className="min-w-0">
      {content}
    </Link>
  );
}
