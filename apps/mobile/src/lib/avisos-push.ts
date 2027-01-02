import { idiomaApp } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

/**
 * Avisos push en la versión web (Android: Chrome; iPhone: solo con la app
 * añadida a la pantalla de inicio, iOS 16.4+).
 *
 * La clave VAPID PÚBLICA va aquí a propósito: es pública por diseño (el
 * navegador la usa para saber que los avisos vienen de nuestro servidor).
 * La privada solo está en los secretos de Supabase.
 */
// prettier-ignore
const VAPID_PUBLICA = "BOf3jeiAmzGGT6nMMC-eWKIh73G-5FYYxzN3W7MRBZTb2N-TPEWNyvFI1H1lXvwGF7b3lmgjHQGmWvHyJQU1z_c"; // gitleaks:allow (clave pública)

export type EstadoAvisos =
  /** El navegador no los soporta (o es la app nativa, aún sin avisos). */
  | "no-disponible"
  /** iPhone/iPad en Safari: hay que añadir la app a la pantalla de inicio. */
  | "instalar-primero"
  | "bloqueados"
  | "activos"
  | "inactivos";

const esWeb = Platform.OS === "web" && typeof window !== "undefined";

function esIos() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function instalada() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function soportado() {
  return (
    esWeb &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function registro() {
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

function bytesClave(b64: string) {
  const relleno = "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function estadoAvisos(sb: SupabaseClient): Promise<EstadoAvisos> {
  if (!esWeb) return "no-disponible";
  if (!soportado())
    return esIos() && !instalada() ? "instalar-primero" : "no-disponible";
  if (Notification.permission === "denied") return "bloqueados";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sus = await reg?.pushManager.getSubscription();
  if (!sus) return "inactivos";
  const { data, error } = await sb.rpc("aviso_push_activo", {
    p_endpoint: sus.endpoint,
  });
  // Sin cobertura no se sabe: mejor no decir que están apagados.
  if (error) throw error;
  return data === true ? "activos" : "inactivos";
}

/** Activación a medias: al cerrar sesión hay que esperarla para poder deshacerla. */
let activando: Promise<unknown> | null = null;

/** Pide permiso y registra este dispositivo. Devuelve el estado final. */
export function activarAvisos(sb: SupabaseClient): Promise<EstadoAvisos> {
  const p = activar(sb);
  const fin = p.catch(() => {}).finally(() => {
    if (activando === fin) activando = null;
  });
  activando = fin;
  return p;
}

async function activar(sb: SupabaseClient): Promise<EstadoAvisos> {
  if (!soportado()) return estadoAvisos(sb);
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted")
    return permiso === "denied" ? "bloqueados" : "inactivos";
  const reg = await registro();
  await navigator.serviceWorker.ready;
  let sus = await reg.pushManager.getSubscription();
  if (!sus) {
    sus = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: bytesClave(VAPID_PUBLICA),
    });
  }
  const j = sus.toJSON();
  const { error } = await sb.rpc("registrar_aviso_push", {
    p_endpoint: sus.endpoint,
    p_p256dh: j.keys?.p256dh ?? "",
    p_auth: j.keys?.auth ?? "",
    p_idioma: idiomaApp(),
  });
  if (error) throw error;
  return "activos";
}

export async function desactivarAvisos(
  sb: SupabaseClient,
): Promise<EstadoAvisos> {
  if (!soportado()) return estadoAvisos(sb);
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sus = await reg?.pushManager.getSubscription();
  if (sus) {
    await sb.rpc("borrar_aviso_push", { p_endpoint: sus.endpoint });
    await sus.unsubscribe().catch(() => {});
  }
  return "inactivos";
}

/** Antes de cerrar sesión: este dispositivo deja de recibir avisos de esta cuenta. */
export async function olvidarEsteDispositivo(sb: SupabaseClient) {
  if (!soportado()) return;
  try {
    if (activando) await Promise.race([activando, new Promise((r) => setTimeout(r, 5000))]);
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sus = await reg?.pushManager.getSubscription();
    if (!sus) return;
    await sb.rpc("borrar_aviso_push", { p_endpoint: sus.endpoint }).then(
      () => {},
      () => {},
    );
    // Siempre se da de baja en el navegador: aunque no haya conexión, los
    // avisos de esta cuenta dejan de llegar (el servidor limpiará la fila).
    await sus.unsubscribe().catch(() => false);
  } catch {
    // Nada más que hacer.
  }
}

/** Si el idioma de la app cambia, el dispositivo se vuelve a registrar con él. */
export async function actualizarIdiomaAvisos(sb: SupabaseClient) {
  if (!soportado() || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sus = await reg?.pushManager.getSubscription();
    if (!sus) return;
    const { data } = await sb.rpc("aviso_push_activo", {
      p_endpoint: sus.endpoint,
    });
    if (data !== true) return;
    const j = sus.toJSON();
    await sb.rpc("registrar_aviso_push", {
      p_endpoint: sus.endpoint,
      p_p256dh: j.keys?.p256dh ?? "",
      p_auth: j.keys?.auth ?? "",
      p_idioma: idiomaApp(),
    });
  } catch {
    // No es importante.
  }
}

export type Aviso =
  | { tipo: "mensaje"; otro: string }
  | { tipo: "mensaje_grupo"; ref: number }
  | { tipo: "solicitud"; ref: number }
  | { tipo: "aceptado"; ref: number; otro: string }
  | { tipo: "conexion"; otro: string }
  | { tipo: "globo"; otro: string }
  | { tipo: "etapa" }
  /** A quienes moderan: el servidor no dice de quién ni sobre quién. */
  | { tipo: "denuncia" }
  | { tipo: "reclamacion" };

/**
 * Pide al servidor que avise a quien corresponda. Sin esperar ni molestar:
 * si falla, la acción ya está hecha y el aviso simplemente no llega.
 */
export function avisar(sb: SupabaseClient, aviso: Aviso) {
  sb.functions.invoke("avisar", { body: aviso }).catch(() => {});
}
