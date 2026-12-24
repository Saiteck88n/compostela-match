import { eleccionVigente, guardarEleccion, type EleccionCookies } from "@compostela/core";
import { useSyncExternalStore } from "react";

const CLAVE = "yagora:cookies";
const oyentes = new Set<() => void>();
/**
 * Solo si el navegador no deja guardar: la última elección (null, retirada)
 * manda sobre lo guardado antes. Con `undefined` vale lo del navegador, así que
 * retirar la elección en una pestaña se nota en las demás.
 */
let memoria: string | null | undefined;

function leer(): string | null {
  if (memoria !== undefined) return memoria;
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

function escribir(valor: string | null) {
  try {
    if (valor) localStorage.setItem(CLAVE, valor);
    else localStorage.removeItem(CLAVE);
    memoria = undefined;
  } catch {
    memoria = valor;
  }
  oyentes.forEach((f) => f());
}

export const elegirCookies = (eleccion: EleccionCookies) => escribir(guardarEleccion(eleccion, Date.now()));
/** Olvida la elección: el banner vuelve a salir. */
export const olvidarEleccionCookies = () => escribir(null);

function suscribir(f: () => void) {
  oyentes.add(f);
  // Lo elegido en otra pestaña.
  window.addEventListener("storage", f);
  return () => {
    oyentes.delete(f);
    window.removeEventListener("storage", f);
  };
}

/** «pendiente» hay que preguntar; «cargando» en la página estática, antes de leer el navegador. */
export function useEleccionCookies(): EleccionCookies | "pendiente" | "cargando" {
  return useSyncExternalStore(
    suscribir,
    () => eleccionVigente(leer(), Date.now()) ?? "pendiente",
    () => "cargando",
  );
}
