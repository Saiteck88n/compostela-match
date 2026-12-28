import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { activarAvisos, estadoAvisos } from "./avisos-push";
import { supabase } from "./supabase";

/**
 * Los avisos vienen puestos: al entrar en la app se pide el permiso (el
 * navegador obliga a que cada persona lo acepte con un toque) y, si ya lo dio
 * en este dispositivo, se activan solos. Con «Ahora no» se vuelve a ofrecer
 * pasada una semana. Quien los apaga en Perfil no recibe más ofertas.
 */
export type MotivoOferta = "inicio" | "conexion" | "grupo" | "mensaje";

/** «no» si los apagó a propósito; si no, cuándo se ofrecieron por última vez. */
const CLAVE = "compostela:avisos-ofrecidos";
const APAGADOS = "no";
const ESPERA_OFERTA_MS = 7 * 86_400_000;
const oyentes = new Set<(m: MotivoOferta) => void>();
const alCambiar = new Set<() => void>();

function suscribir<T>(lista: Set<T>, f: T) {
  lista.add(f);
  return () => {
    lista.delete(f);
  };
}

export const alOfrecerAvisos = (f: (m: MotivoOferta) => void) => suscribir(oyentes, f);
/** Avisa cuando se encienden o apagan los avisos de este dispositivo. */
export const alCambiarAvisos = (f: () => void) => suscribir(alCambiar, f);

/** Recuerda lo que ha elegido la persona y actualiza las pantallas abiertas. */
export async function recordarAvisos(encendidos: boolean) {
  await AsyncStorage.setItem(CLAVE, encendidos ? String(Date.now()) : APAGADOS).catch(() => {});
  alCambiar.forEach((f) => f());
}

/** Los apagó a propósito en este dispositivo: no se le insiste. */
export async function avisosApagados() {
  return (await AsyncStorage.getItem(CLAVE).catch(() => null)) === APAGADOS;
}

export async function ofrecerAvisos(motivo: MotivoOferta) {
  if (Platform.OS !== "web" || !supabase || oyentes.size === 0) return;
  try {
    const guardado = await AsyncStorage.getItem(CLAVE);
    if (guardado === APAGADOS) return;
    if ((await estadoAvisos(supabase)) !== "inactivos") return;
    // Permiso ya dado (p. ej. tras cerrar sesión y volver a entrar): sin preguntar.
    if (Notification.permission === "granted") {
      const estado = await activarAvisos(supabase).catch(() => "inactivos");
      if (estado === "activos") return await recordarAvisos(true);
    }
    if (guardado && Date.now() - Number(guardado) < ESPERA_OFERTA_MS) return;
    await AsyncStorage.setItem(CLAVE, String(Date.now()));
    oyentes.forEach((f) => f(motivo));
  } catch {
    // Sin avisos no pasa nada: siguen en Chats y en Perfil.
  }
}
