import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Manrope } from "next/font/google";
import { MotionRoot } from "@/components/ui/MotionPrimitives";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

// Utilisée uniquement pour les chiffres tabulaires (statistiques et résultats)
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-tabular",
  display: "swap",
});

export const metadata: Metadata = {
  title: "2ACE | Plateforme électorale — Anciens Caïmans de l'ESATIC",
  description:
    "Plateforme institutionnelle de gestion des élections de la 2ACE — Association des Anciens Caïmans de l'ESATIC.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="fr"
      className={`${plusJakarta.variable} ${manrope.variable}`}
    >
      <body className="min-h-screen bg-white text-[#26332D] font-sans antialiased">
        <MotionRoot>{children}</MotionRoot>
      </body>
    </html>
  );
}
