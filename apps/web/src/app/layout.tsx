import { C, TEMA, WEB_PUBLICA } from "@compostela/core";
import type { Metadata, Viewport } from "next";
import { Anton, Fraunces, Instrument_Serif, Inter, Nunito } from "next/font/google";
import type { CSSProperties } from "react";
import "./globals.css";

// Next descarga las fuentes y las sirve desde nuestro propio dominio, así que no
// dependemos de Google en runtime. Dos juegos, según el tema (ver tokens.ts):
//   «flecha»: Anton (titulares), Instrument Serif (frases), Inter (texto).
//   «clasico»: Fraunces (titulares y frases) y Nunito (texto).
const anton = Anton({ variable: "--font-display", weight: "400", subsets: ["latin"], display: "swap" });
const instrument = Instrument_Serif({
  variable: "--font-editorial",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});
const inter = Inter({ variable: "--font-body", subsets: ["latin"], display: "swap" });
const fraunces = Fraunces({ variable: "--font-display", subsets: ["latin"], display: "swap", preload: false });
const frauncesEditorial = Fraunces({ variable: "--font-editorial", subsets: ["latin"], display: "swap", preload: false });
const nunito = Nunito({ variable: "--font-body", subsets: ["latin"], display: "swap", preload: false });

const FUENTES =
  TEMA === "clasico"
    ? `${fraunces.variable} ${frauncesEditorial.variable} ${nunito.variable}`
    : `${anton.variable} ${instrument.variable} ${inter.variable}`;

export const metadata: Metadata = {
  metadataBase: new URL(WEB_PUBLICA),
  title: "Compostela Match",
  description:
    "Encuentra compañía compatible para hacer el Camino de Santiago: personas y grupos que caminan a tu ritmo.",
};

export const viewport: Viewport = {
  themeColor: C.bg,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${FUENTES} h-full antialiased`}
      style={{ "--background": C.bg, "--foreground": C.text } as CSSProperties}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
