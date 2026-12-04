import { idiomaApp } from "@compostela/core";
import { Platform } from "react-native";

/**
 * Traducir mensajes del chat con el traductor que lleva dentro el navegador
 * (Translator y LanguageDetector de Chrome y Edge de escritorio). El texto no
 * sale del dispositivo: ni a nuestro servidor ni a nadie. Donde el navegador
 * no lo tiene, el botón no aparece.
 */

type Disponibilidad = "unavailable" | "downloadable" | "downloading" | "available";
type Traductor = { translate(texto: string): Promise<string> };
type Detector = { detect(texto: string): Promise<{ detectedLanguage: string; confidence: number }[]> };
type Global = {
  Translator?: {
    availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<Disponibilidad>;
    create(o: { sourceLanguage: string; targetLanguage: string }): Promise<Traductor>;
  };
  LanguageDetector?: { create(): Promise<Detector> };
};

const g = (typeof self !== "undefined" ? self : {}) as Global;

export function traductorDisponible(): boolean {
  return Platform.OS === "web" && !!g.Translator && !!g.LanguageDetector;
}

export class ErrorTraduccion extends Error {}

let detector: Promise<Detector> | null = null;
const traductores = new Map<string, Promise<Traductor>>();

/**
 * Traduce al idioma de la app. Devuelve null si el mensaje ya está en tu
 * idioma. Lanza ErrorTraduccion si no se puede (idioma no soportado, etc.).
 */
export async function traducirMensaje(texto: string): Promise<string | null> {
  if (!traductorDisponible()) throw new ErrorTraduccion("no-disponible");
  const destino = idiomaApp();
  detector ??= g.LanguageDetector!.create();
  let origen: string | undefined;
  try {
    const r = await (await detector).detect(texto);
    origen = r[0]?.detectedLanguage;
    if (!origen || origen === "und" || (r[0]?.confidence ?? 0) < 0.4) throw new Error();
  } catch {
    detector = null;
    throw new ErrorTraduccion("idioma-desconocido");
  }
  // «pt-BR» o «zh-Hant» cuentan como su idioma base.
  if (origen.split("-")[0] === destino) return null;
  const par = { sourceLanguage: origen, targetLanguage: destino };
  const clave = `${origen}>${destino}`;
  let t = traductores.get(clave);
  if (!t) {
    if ((await g.Translator!.availability(par)) === "unavailable") throw new ErrorTraduccion("par-no-soportado");
    t = g.Translator!.create(par);
    traductores.set(clave, t);
  }
  try {
    return await (await t).translate(texto);
  } catch {
    traductores.delete(clave);
    throw new ErrorTraduccion("fallo");
  }
}
