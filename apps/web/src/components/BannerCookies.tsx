"use client";

import Link from "next/link";
import { elegirCookies, olvidarEleccionCookies, useEleccionCookies } from "@/lib/cookies";
import { C, fontBody } from "@/lib/tokens";

export type TextosBanner = { titulo: string; texto: string; aceptar: string; rechazar: string; mas: string };

/**
 * Pregunta por las cookies opcionales. Los textos llegan ya traducidos desde el
 * servidor para no mandar todos los idiomas al navegador. Aceptar y Rechazar
 * son iguales a propósito: rechazar tiene que ser tan fácil como aceptar.
 */
export function BannerCookies({ textos, enlace }: { textos: TextosBanner; enlace: string }) {
  if (useEleccionCookies() !== "pendiente") return null;
  const boton = "flex-1 sm:flex-none focus-visible:outline-3 focus-visible:outline-offset-2 cursor-pointer";
  const estilo = { background: C.gold, color: C.onGold, padding: "12px 24px", fontWeight: 700, fontSize: 15, outlineColor: C.text };
  return (
    <section
      aria-label={textos.titulo}
      className="banner-cookies fixed inset-x-0 bottom-0 z-50 shadow-lg"
      style={{ ...fontBody, background: C.card, color: C.text, borderTop: `2px solid ${C.gold}`, paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center gap-4 justify-between">
        <p className="basis-80 grow" style={{ fontSize: 14.5, lineHeight: 1.5, maxWidth: "70ch" }}>
          {textos.texto}{" "}
          <Link href={enlace} className="underline" style={{ color: C.text, fontWeight: 700 }}>
            {textos.mas}
          </Link>
        </p>
        <div className="flex gap-3 w-full sm:w-auto">
          <button type="button" className={boton} style={estilo} onClick={() => elegirCookies("rechazadas")}>
            {textos.rechazar}
          </button>
          <button type="button" className={boton} style={estilo} onClick={() => elegirCookies("aceptadas")}>
            {textos.aceptar}
          </button>
        </div>
      </div>
    </section>
  );
}

/** Para cambiar de opinión: borra la elección y vuelve a salir el banner. */
export function CambiarCookies({ texto }: { texto: string }) {
  return (
    <button
      type="button"
      className="mt-3 rounded-full cursor-pointer"
      style={{ border: `1.5px solid ${C.text}`, color: C.text, padding: "8px 18px", fontWeight: 700 }}
      onClick={olvidarEleccionCookies}
    >
      {texto}
    </button>
  );
}
