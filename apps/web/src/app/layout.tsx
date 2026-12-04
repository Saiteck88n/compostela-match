import { WEB_PUBLICA } from "@compostela/core";
import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito } from "next/font/google";
import "./globals.css";

// Fraunces para titulares, Nunito para el resto. Next las descarga y las sirve
// desde nuestro propio dominio, así que no dependemos de Google en runtime.
const fraunces = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

const nunito = Nunito({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(WEB_PUBLICA),
  title: "Compostela Match",
  description:
    "Encuentra compañía compatible para hacer el Camino de Santiago: personas y grupos que caminan a tu ritmo.",
};

export const viewport: Viewport = {
  themeColor: "#F2F5FB",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${fraunces.variable} ${nunito.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
