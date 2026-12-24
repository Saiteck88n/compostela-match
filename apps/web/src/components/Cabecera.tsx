import { URL_APP } from "@compostela/core";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Cookies } from "@/components/Cookies";
import { SelectorIdioma } from "@/components/SelectorIdioma";
import { Simbolo } from "@/components/Simbolo";
import { enlace, traductor, type Idioma } from "@/i18n";
import { C, fontDisplay } from "@/lib/tokens";

/**
 * Cabecera de las páginas interiores: la misma marca que la portada (símbolo y
 * YAGORA), el selector de idioma, el botón de la app y el enlace de vuelta.
 * Lleva también el banner de cookies, para que salga en todas ellas.
 */
export function Cabecera({
  idioma,
  ruta,
  volver,
}: {
  idioma: Idioma;
  /** Esta página sin prefijo de idioma, para el selector. */
  ruta: string;
  volver?: { href: string; texto: string };
}) {
  const t = traductor(idioma);
  return (
    <header>
      <Cookies idioma={idioma} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href={enlace(idioma, "/")}
          className="flex items-center gap-3"
          style={{ ...fontDisplay, fontSize: 22, letterSpacing: 1, color: C.text }}
        >
          <Simbolo tam={34} />
          YAGORA
        </Link>
        <div className="flex items-center gap-4">
          <SelectorIdioma idioma={idioma} ruta={ruta} color={C.text} fondo={C.card} />
          <a href={URL_APP} style={{ background: C.gold, color: C.onGold, padding: "10px 18px", fontWeight: 700 }}>
            {t("Abrir la app")}
          </a>
        </div>
      </div>
      {volver ? (
        <Link
          href={volver.href}
          className="inline-flex items-center gap-1 mt-8"
          style={{ color: C.sky, fontWeight: 700 }}
        >
          <ChevronLeft size={18} aria-hidden />
          {volver.texto}
        </Link>
      ) : null}
    </header>
  );
}
