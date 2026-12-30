import { IDIOMAS_APP, concordarRuta, idiomaApp, setIdiomaApp, type IdiomaApp } from "@compostela/core";
import type { Metadata } from "next";
import { de } from "./de";
import { en } from "./en";
import { fr } from "./fr";
import { it } from "./it";
import { ja } from "./ja";
import { ko } from "./ko";
import { pt } from "./pt";
import { zh } from "./zh";

/**
 * Idiomas de la web pública. El español va en la raíz (/caminos) y el resto
 * con prefijo (/en/caminos). Los textos se escriben en español dentro de
 * t("…"); cada idioma es un diccionario «español → traducción» y un test
 * (i18n.test.ts) falla si a alguno le falta un texto.
 *
 * Son diccionarios propios de la web (no los de la app) para no cargar en el
 * móvil textos que solo salen aquí.
 */

export type Idioma = IdiomaApp;
export const IDIOMAS = IDIOMAS_APP;
export const OTROS_IDIOMAS = IDIOMAS.filter((i) => i.k !== "es").map((i) => i.k) as Exclude<Idioma, "es">[];

export const DICCIONARIOS_WEB: Record<Exclude<Idioma, "es">, Record<string, string>> = { en, fr, it, de, pt, zh, ko, ja };

export type T = (es: string, vars?: Record<string, string | number>) => string;

/** Función de traducción para un idioma concreto (sin estado global). */
export function traductor(idioma: Idioma): T {
  return (es, vars) => {
    const texto = idioma === "es" ? es : (DICCIONARIOS_WEB[idioma][es] ?? es);
    if (!vars) return texto;
    return concordarRuta(idioma, texto, vars.ruta).replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
  };
}

export function esIdiomaWeb(v: unknown): v is Exclude<Idioma, "es"> {
  return OTROS_IDIOMAS.includes(v as Exclude<Idioma, "es">);
}

/** La misma página en otro idioma: «/caminos» → «/en/caminos». */
export function enlace(idioma: Idioma, ruta: string): string {
  if (idioma === "es") return ruta;
  return ruta === "/" ? `/${idioma}` : `/${idioma}${ruta}`;
}

/** Locale para números y fechas. */
export function localeDe(idioma: Idioma): string {
  return IDIOMAS.find((i) => i.k === idioma)?.locale ?? "es-ES";
}

/** canonical + hreflang de una página, para que Google enlace sus idiomas. */
export function alternativas(
  idioma: Idioma,
  ruta: string,
  idiomas: readonly Idioma[] = IDIOMAS.map((i) => i.k),
): Metadata["alternates"] {
  const canonical = enlace(idioma, ruta);
  if (!idiomas.includes(idioma)) return { canonical };
  const languages: Record<string, string> = { "x-default": ruta };
  for (const k of idiomas) languages[k] = enlace(k, ruta);
  return { canonical, languages };
}

/** Lo mismo para páginas que solo salen en los buscadores en algunos idiomas; en el resto, noindex. */
export function soloEn(idiomas: readonly Idioma[], idioma: Idioma, ruta: string): Metadata {
  return {
    alternates: alternativas(idioma, ruta, idiomas),
    ...(idiomas.includes(idioma) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** El texto legal solo está escrito en estos idiomas. */
export const IDIOMAS_LEGALES: readonly Idioma[] = ["es", "en"];

/**
 * Lee datos del núcleo que se traducen con tr() (nombres y descripciones de
 * rutas) en un idioma. Es síncrono a propósito: cambia el idioma global,
 * lee y lo deja como estaba, sin que otra página pueda colarse en medio.
 */
export function enIdioma<R>(idioma: Idioma, leer: () => R): R {
  const antes = idiomaApp();
  setIdiomaApp(idioma);
  try {
    return leer();
  } finally {
    setIdiomaApp(antes);
  }
}
