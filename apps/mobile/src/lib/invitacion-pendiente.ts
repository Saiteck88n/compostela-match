import { codigoDeInvitacion, esCodigoInvitacion } from "@compostela/core";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import { useState, useSyncExternalStore } from "react";
import { Platform } from "react-native";

/**
 * Invitación a un grupo abierta sin sesión: se guarda en este dispositivo hasta
 * que entras y completas tu perfil (como mucho un día), y entonces se abre.
 *
 * En la web el código llega en la barra de direcciones (/invitacion#c=…). En la
 * app nativa llega con el enlace que abre la app (el mismo https o
 * compostelamatch://invitacion#c=…), que se lee con expo-linking.
 */
const CLAVE = "compostela:invitacion";
const esWeb = Platform.OS === "web" && typeof window !== "undefined";
const esNativa = Platform.OS !== "web";
const UN_DIA = 864e5;

type Guardada = { c: string; t: number };

function valida(v: unknown): Guardada | null {
  const g = v as Partial<Guardada> | null;
  if (!g?.c || !esCodigoInvitacion(g.c) || Date.now() - (g.t ?? 0) > UN_DIA) return null;
  return { c: g.c, t: g.t ?? 0 };
}

// --- App nativa: memoria + AsyncStorage, con aviso a la pantalla abierta ---

let memoria: Guardada | null = null;
/** Hasta leer lo guardado y el enlace de arranque no se sabe si hay invitación. */
let pendientesDeLeer = 2;
type Estado = { codigo: string | null; listo: boolean };
let estado: Estado = { codigo: null, listo: false };
const oyentes = new Set<() => void>();

function avisar() {
  const codigo = valida(memoria)?.c ?? null;
  const listo = pendientesDeLeer <= 0;
  if (codigo !== estado.codigo || listo !== estado.listo) estado = { codigo, listo };
  oyentes.forEach((f) => f());
}

function leido() {
  pendientesDeLeer--;
  avisar();
}

function fijar(v: Guardada | null) {
  memoria = v;
  avisar();
  if (v) AsyncStorage.setItem(CLAVE, JSON.stringify(v)).catch(() => {});
  else AsyncStorage.removeItem(CLAVE).catch(() => {});
}

function recibirUrl(url: string | null) {
  const c = codigoDeInvitacion(url);
  if (c) fijar({ c, t: Date.now() });
}

if (esNativa) {
  // Lo guardado de otra vez, sin pisar un enlace que haya llegado mientras.
  AsyncStorage.getItem(CLAVE)
    .then((t) => {
      if (memoria) return;
      const v = valida(JSON.parse(t ?? "null"));
      if (v) memoria = v;
    })
    .catch(() => {})
    .finally(leido);
  Linking.getInitialURL()
    .then(recibirUrl)
    .catch(() => {})
    .finally(leido);
  Linking.addEventListener("url", ({ url }) => recibirUrl(url));
}

function suscribir(f: () => void) {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}

// --- API común ---

/** Código del enlace (#c=…), si la página se abrió con uno (solo web). */
export function codigoDelEnlace(): string | null {
  if (!esWeb) return null;
  const c = codigoDeInvitacion(window.location.href);
  // Fuera de la barra de direcciones y del historial en cuanto se lee.
  if (window.location.hash) history.replaceState(null, "", window.location.pathname);
  return c;
}

export function guardarInvitacion(codigo: string) {
  if (!esCodigoInvitacion(codigo)) return;
  if (esNativa) return fijar({ c: codigo, t: Date.now() });
  if (!esWeb) return;
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ c: codigo, t: Date.now() }));
  } catch {
    /* ignorar */
  }
}

export function invitacionPendiente(): string | null {
  if (esNativa) return valida(memoria)?.c ?? null;
  if (!esWeb) return null;
  try {
    return valida(JSON.parse(localStorage.getItem(CLAVE) ?? "null"))?.c ?? null;
  } catch {
    return null;
  }
}

const ESTADO_INICIAL: Estado = { codigo: null, listo: false };

/**
 * La invitación pendiente y si ya se sabe (en la app nativa se lee sin
 * esperar al arrancar). Vuelve a pintar si llega un enlace con la app abierta.
 */
export function useInvitacionPendiente(): Estado {
  const nativo = useSyncExternalStore(suscribir, () => estado, () => ESTADO_INICIAL);
  const [web] = useState<Estado>(() => ({ codigo: esNativa ? null : invitacionPendiente(), listo: true }));
  return esNativa ? nativo : web;
}

export function olvidarInvitacion() {
  if (esNativa) return fijar(null);
  if (!esWeb) return;
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    /* ignorar */
  }
  // Quita el código de la barra de direcciones (y del historial).
  if (window.location.hash) history.replaceState(null, "", window.location.pathname);
}
