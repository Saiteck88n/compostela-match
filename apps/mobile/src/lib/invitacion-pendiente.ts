import { Platform } from "react-native";

/**
 * Invitación a un grupo abierta sin sesión: se guarda en este navegador hasta
 * que entras y completas tu perfil (como mucho un día), y entonces se abre.
 */
const CLAVE = "compostela:invitacion";
const esWeb = Platform.OS === "web" && typeof window !== "undefined";
const CODIGO = /^[0-9a-f]{64}$/;

/** Código del enlace (#c=…), si la página se abrió con uno. */
export function codigoDelEnlace(): string | null {
  if (!esWeb) return null;
  const c = new URLSearchParams(window.location.hash.slice(1)).get("c");
  // Fuera de la barra de direcciones y del historial en cuanto se lee.
  if (window.location.hash) history.replaceState(null, "", window.location.pathname);
  return c && CODIGO.test(c) ? c : null;
}

export function guardarInvitacion(codigo: string) {
  if (!esWeb) return;
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ c: codigo, t: Date.now() }));
  } catch {
    /* ignorar */
  }
}

export function invitacionPendiente(): string | null {
  if (!esWeb) return null;
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as { c?: string; t?: number } | null;
    if (!v?.c || !CODIGO.test(v.c) || Date.now() - (v.t ?? 0) > 864e5) return null;
    return v.c;
  } catch {
    return null;
  }
}

export function olvidarInvitacion() {
  if (!esWeb) return;
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    /* ignorar */
  }
  // Quita el código de la barra de direcciones (y del historial).
  if (window.location.hash) history.replaceState(null, "", window.location.pathname);
}
