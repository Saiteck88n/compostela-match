import { concordarRuta } from "./concordancia";
import { de } from "./de";
import { en } from "./en";
import { fr } from "./fr";
import { it } from "./it";
import { ja } from "./ja";
import { ko } from "./ko";
import { pt } from "./pt";
import { zh } from "./zh";

/**
 * Idiomas de la interfaz.
 *
 * Los textos se escriben en español dentro del código, envueltos en `tr()`.
 * Cada idioma es un diccionario «texto en español → traducción». Un test
 * (i18n.test.ts) recorre el código y falla si a algún idioma le falta un texto.
 * Variables con llaves: tr("Paso {n} de {total}", { n: 1, total: 4 }).
 */

export const IDIOMAS_APP = [
  { k: "es", nombre: "Español", locale: "es-ES" },
  { k: "en", nombre: "English", locale: "en-GB" },
  { k: "fr", nombre: "Français", locale: "fr-FR" },
  { k: "it", nombre: "Italiano", locale: "it-IT" },
  { k: "de", nombre: "Deutsch", locale: "de-DE" },
  { k: "pt", nombre: "Português", locale: "pt-PT" },
  { k: "zh", nombre: "中文", locale: "zh-CN" },
  { k: "ko", nombre: "한국어", locale: "ko-KR" },
  { k: "ja", nombre: "日本語", locale: "ja-JP" },
] as const;

export type IdiomaApp = (typeof IDIOMAS_APP)[number]["k"];
export type Diccionario = Record<string, string>;

export const DICCIONARIOS: Record<Exclude<IdiomaApp, "es">, Diccionario> = { en, fr, it, de, pt, zh, ko, ja };

let actual: IdiomaApp = "es";

export function setIdiomaApp(i: IdiomaApp) {
  actual = i;
}

export function idiomaApp(): IdiomaApp {
  return actual;
}

/** Locale para fechas y números ("es-ES", "en-GB"…). */
export function localeApp(): string {
  return IDIOMAS_APP.find((i) => i.k === actual)?.locale ?? "es-ES";
}

export function esIdiomaApp(v: unknown): v is IdiomaApp {
  return IDIOMAS_APP.some((i) => i.k === v);
}

/**
 * Elige idioma a partir de los del dispositivo ("pt-BR", "zh-Hant-TW"…). Si
 * ninguno está traducido, inglés: lo entiende la mayoría de peregrinos.
 */
export function idiomaDesdeLocales(locales: readonly string[]): IdiomaApp {
  for (const l of locales) {
    const base = l.toLowerCase().split(/[-_]/)[0];
    if (esIdiomaApp(base)) return base;
  }
  return "en";
}

/** Traduce un texto escrito en español. Sin traducción, se queda en español. */
export function tr(es: string, vars?: Record<string, string | number>): string {
  const texto = actual === "es" ? es : (DICCIONARIOS[actual][es] ?? es);
  if (!vars) return texto;
  return concordarRuta(actual, texto, vars.ruta).replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
export { concordarRuta } from "./concordancia";
export { catalogoServidor, trServidor } from "./servidor";
