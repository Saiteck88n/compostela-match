import { useEffect, useState } from "react";
import { Platform } from "react-native";

/**
 * Modo sin conexión (Premium, web): guarda una copia de la app en el
 * service worker y, solo en este dispositivo, una copia de tu perfil, tu
 * etapa y tu credencial para verlos en la Meseta o en O Cebreiro sin
 * cobertura. Nada de esto se envía a ningún sitio. Al desactivarlo o al
 * cerrar sesión se borra todo.
 */

const esWeb = Platform.OS === "web" && typeof window !== "undefined";
const CLAVE = "compostela:sin-conexion";
const PREFIJO = "compostela:copia:";
/** El mismo nombre que en public/sw.js (si se cambia allí, cámbialo aquí). */
const CACHE_SW = "compostela-sin-conexion-v1";

export function sinConexionDisponible(): boolean {
  return esWeb && "serviceWorker" in navigator && "caches" in window;
}

export function sinConexionActivo(): boolean {
  try {
    return esWeb && localStorage.getItem(CLAVE) === "1";
  } catch {
    return false;
  }
}

/** ¿Hay red ahora? (en la app nativa se asume que sí). */
export function hayRed(): boolean {
  return !esWeb || navigator.onLine !== false;
}

async function hablarConWorker<T>(mensaje: object, esperaMs = 60_000): Promise<T | null> {
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const worker = reg.active ?? reg.waiting ?? reg.installing;
  if (!worker) return null;
  return new Promise<T | null>((ok) => {
    const canal = new MessageChannel();
    const t = setTimeout(() => ok(null), esperaMs);
    canal.port1.onmessage = (e) => {
      clearTimeout(t);
      ok(e.data as T);
    };
    worker.postMessage(mensaje, [canal.port2]);
  });
}

/** Ficheros de la app ya cargados en esta página (código, fuentes, imágenes propias). */
function ficherosDeLaApp(): string[] {
  const urls = new Set<string>();
  for (const e of performance.getEntriesByType("resource")) {
    try {
      const u = new URL(e.name);
      if (u.origin === location.origin) urls.add(u.pathname);
    } catch {
      /* ignorar */
    }
  }
  document.querySelectorAll<HTMLScriptElement>("script[src]").forEach((s) => urls.add(new URL(s.src).pathname));
  document.querySelectorAll<HTMLLinkElement>("link[href]").forEach((l) => urls.add(new URL(l.href).pathname));
  return [...urls];
}

/** Descarga la app para usarla sin red. Devuelve cuántos ficheros se han guardado. */
export async function activarSinConexion(): Promise<number> {
  if (!sinConexionDisponible()) throw new Error("no-disponible");
  const r = await hablarConWorker<{ ok: boolean; n: number }>({ tipo: "guardar", urls: ficherosDeLaApp() });
  if (!r?.ok) throw new Error("sin-copia");
  localStorage.setItem(CLAVE, "1");
  return r.n;
}

/**
 * Con el modo activo y con red, renueva la copia de la app como mucho cada
 * 12 h (así se queda con la última versión publicada).
 */
export function refrescarCopiaApp() {
  if (!sinConexionActivo() || !hayRed() || !sinConexionDisponible()) return;
  const CLAVE_REFRESCO = "compostela:sin-conexion:refresco";
  try {
    if (Date.now() - Number(localStorage.getItem(CLAVE_REFRESCO) || 0) < 12 * 3600_000) return;
    localStorage.setItem(CLAVE_REFRESCO, String(Date.now()));
  } catch {
    return;
  }
  hablarConWorker({ tipo: "guardar", urls: ficherosDeLaApp() }).catch(() => null);
}

export async function desactivarSinConexion(): Promise<void> {
  if (!esWeb) return;
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    /* ignorar */
  }
  borrarCopias();
  if (sinConexionDisponible()) await hablarConWorker({ tipo: "borrar" }, 10_000).catch(() => null);
}

/** Ficheros guardados ahora mismo (0 si no hay copia). */
export async function ficherosGuardados(): Promise<number> {
  if (!sinConexionDisponible() || !(await caches.has(CACHE_SW))) return 0;
  const cache = await caches.open(CACHE_SW);
  return (await cache.keys()).length;
}

// ---------- Copias de tus datos (solo en este dispositivo) ----------
//
// Cada copia lleva el id de su dueño y solo se lee para esa misma persona:
// si en el navegador entra otra cuenta, no ve nada de la anterior.

let dueno: string | null = null;

/** Quién ha iniciado sesión (lo fija el perfil). Si cambia, se borran las copias de la otra persona. */
export function fijarDuenoCopias(uid: string | null) {
  if (uid && uid !== duenoGuardado()) borrarCopias();
  dueno = uid;
  if (uid) escribir("dueno", uid);
}

function duenoGuardado(): string | null {
  try {
    return localStorage.getItem(PREFIJO + "dueno");
  } catch {
    return null;
  }
}

/**
 * Sin red y sin poder renovar la sesión: el uid de la última sesión
 * guardada por Supabase en este navegador (nunca «cualquier copia»).
 */
export function uidUltimaSesion(): string | null {
  if (!esWeb) return null;
  try {
    for (const k of Object.keys(localStorage)) {
      if (!/^sb-.+-auth-token$/.test(k)) continue;
      const id = (JSON.parse(localStorage.getItem(k) ?? "null") as { user?: { id?: string } } | null)?.user?.id;
      if (typeof id === "string") return id;
    }
  } catch {
    /* ignorar */
  }
  return null;
}

function escribir(clave: string, valor: string) {
  try {
    localStorage.setItem(PREFIJO + clave, valor);
  } catch {
    /* almacén lleno: sin copia */
  }
}

/** Guarda una copia, solo si el modo está activado y se sabe de quién es. */
export function guardarCopia(clave: string, valor: unknown) {
  if (!sinConexionActivo() || !dueno) return;
  escribir(clave, JSON.stringify({ uid: dueno, v: valor }));
}

export function leerCopia<T>(clave: string): T | null {
  if (!sinConexionActivo() || !dueno) return null;
  try {
    const bruto = localStorage.getItem(PREFIJO + clave);
    const c = bruto ? (JSON.parse(bruto) as { uid?: string; v?: T }) : null;
    return c && c.uid === dueno && c.v !== undefined ? c.v : null;
  } catch {
    return null;
  }
}

export function borrarCopia(clave: string) {
  try {
    localStorage.removeItem(PREFIJO + clave);
  } catch {
    /* ignorar */
  }
}

/**
 * ¿Este error es por falta de red? Solo entonces se enseña la copia. Si el
 * servidor responde con un error (permiso, bloqueo, quedada cancelada…), la
 * copia ya no vale y se borra.
 */
export function copiaSiSinRed<T>(clave: string, error: { code?: string; message?: string } | null): T | null {
  const deRed = !hayRed() || !error?.code || /fetch|network|load failed/i.test(error?.message ?? "");
  if (deRed) return leerCopia<T>(clave);
  borrarCopia(clave);
  return null;
}

/** Borra todas las copias (al desactivar el modo, cerrar sesión o cambiar de cuenta). */
export function borrarCopias() {
  if (!esWeb) return;
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIJO)) localStorage.removeItem(k);
  } catch {
    /* ignorar */
  }
}

/** true mientras el navegador dice que no hay red. */
export function useSinRed(): boolean {
  const [sinRed, setSinRed] = useState(() => !hayRed());
  useEffect(() => {
    if (!esWeb) return;
    const on = () => setSinRed(false);
    const off = () => setSinRed(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return sinRed;
}
