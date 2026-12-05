import type { Metadata } from "next";
import {
  Dela_Gothic_One,
  JetBrains_Mono,
  Noto_Sans_Devanagari,
  Noto_Sans_Tamil,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";

const delaGothicOne = Dela_Gothic_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  weight: ["400", "500", "600", "700"],
  subsets: ["devanagari"],
  variable: "--font-deva",
  display: "swap",
});

const notoTamil = Noto_Sans_Tamil({
  weight: ["400", "500", "600", "700"],
  subsets: ["tamil"],
  variable: "--font-tamil",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NAGRIKLENS — Audit Before You Pay | Pune Metro Pink Line Edition",
  description:
    "Read clearly. Spot traps. Act fairly — in your own language. Hybrid Gemini 3.6 Flash extraction + integer-paise deterministic civic audit.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const fontVars = [
    delaGothicOne.variable,
    spaceGrotesk.variable,
    notoDevanagari.variable,
    notoTamil.variable,
    jetbrainsMono.variable,
  ].join(" ");

  return (
    <html lang="en" className={fontVars}>
      <body className="min-h-screen bg-[#FDF7FA] text-[#09090B] antialiased selection:bg-[#EC4899] selection:text-white">
        <div className="noise-overlay" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
