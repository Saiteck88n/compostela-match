import { tr } from "@compostela/core";
import { Platform } from "react-native";

/**
 * Ayudas para la versión web (la que usan los amigos desde el navegador).
 *
 * La sesión se guarda en el almacenamiento del navegador. Se pierde si:
 *  - el navegador no deja guardar (modo privado, cookies bloqueadas),
 *  - se abre desde el navegador interno de otra app (Gmail, Instagram…),
 *    que borra los datos al cerrarse.
 * Instalada en la pantalla de inicio, la app tiene su propio almacén estable.
 */

const CLAVE_AVISO = "compostela:aviso-instalar-visto";

/**
 * Android (Chrome): el navegador ofrece instalar la app con su propio diálogo.
 * Guardamos el aviso para lanzarlo desde nuestro botón «Instalar».
 */
type AvisoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let avisoInstalar: AvisoInstalar | null = null;
const oyentes = new Set<() => void>();
if (Platform.OS === "web" && typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    avisoInstalar = e as AvisoInstalar;
    oyentes.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    avisoInstalar = null;
    oyentes.forEach((f) => f());
  });
}

export function puedeInstalar(): boolean {
  return avisoInstalar !== null;
}

/** Avisa cuando cambia si se puede instalar; devuelve la función para dejar de escuchar. */
export function alCambiarInstalable(f: () => void): () => void {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

/** Abre el diálogo de instalación del navegador. true si se ha instalado. */
export async function instalarApp(): Promise<boolean> {
  if (!avisoInstalar) return false;
  const aviso = avisoInstalar;
  await aviso.prompt();
  const { outcome } = await aviso.userChoice;
  avisoInstalar = null;
  oyentes.forEach((f) => f());
  return outcome === "accepted";
}

/** ¿Puede el navegador guardar datos? (en modo privado a veces no). */
export function almacenDisponible(): boolean {
  if (Platform.OS !== "web") return true;
  try {
    const k = "compostela:prueba";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

/** ¿Está abierta como app instalada (pantalla de inicio)? */
export function abiertaComoApp(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.("(display-mode: standalone)").matches === true;
}

/** iPhone o iPad (los iPad modernos se presentan como Mac con pantalla táctil). */
function esIOS(): boolean {
  const ua = window.navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1);
}

function esMovil(): boolean {
  return esIOS() || /Android/.test(window.navigator.userAgent);
}

/** Navegador interno de otra app: borra la sesión al cerrarse. */
function navegadorInterno(): boolean {
  return /FBAN|FBAV|Instagram|Line\/|GSA\/|WhatsApp|Gmail|LinkedInApp|Twitter/i.test(window.navigator.userAgent);
}

export type ConsejoWeb = { titulo: string; texto: string };

/** Consejo para no tener que entrar cada vez, o null si no hace falta. */
export function consejoInstalar(): ConsejoWeb | null {
  if (Platform.OS !== "web" || typeof window === "undefined" || abiertaComoApp()) return null;
  if (!almacenDisponible()) {
    return {
      titulo: tr("Tu navegador no guarda la sesión"),
      texto: tr("Parece que estás en modo privado o con las cookies bloqueadas. Ábrela en una pestaña normal para no tener que entrar cada vez."),
    };
  }
  if (!esMovil()) return null;
  if (navegadorInterno()) {
    return {
      titulo: tr("Ábrela en tu navegador"),
      texto: esIOS()
        ? tr("La has abierto desde otra app, que borra la sesión al cerrarla. Ábrela en Safari (menú ··· › Abrir en Safari) y añádela a la pantalla de inicio.")
        : tr("La has abierto desde otra app, que borra la sesión al cerrarla. Ábrela en Chrome (menú ⋮ › Abrir en Chrome) y añádela a la pantalla de inicio."),
    };
  }
  if (window.localStorage.getItem(CLAVE_AVISO)) return null;
  return {
    titulo: tr("Tenla como una app"),
    texto: esIOS()
      ? tr("En Safari, pulsa Compartir y luego «Añadir a pantalla de inicio». Se abrirá a pantalla completa y sin tener que entrar cada vez.")
      : tr("En Chrome, abre el menú ⋮ y pulsa «Añadir a pantalla de inicio» o «Instalar aplicación». Se abrirá a pantalla completa y sin tener que entrar cada vez."),
  };
}

export function ocultarConsejoInstalar() {
  try {
    window.localStorage.setItem(CLAVE_AVISO, "1");
  } catch {
    // Sin almacén no podemos recordarlo; no pasa nada.
  }
}
