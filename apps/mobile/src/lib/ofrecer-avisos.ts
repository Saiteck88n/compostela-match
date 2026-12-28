import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { activarAvisos, estadoAvisos } from "./avisos-push";
import { supabase } from "./supabase";

/**
 * Los avisos vienen puestos: al entrar en la app se pide el permiso (el
 * navegador obliga a que cada persona lo acepte con un toque) y, si esta cuenta
 * ya los tenía en este dispositivo, vuelven solos al entrar de nuevo. Con «Ahora
 * no» se ofrecen otra vez pasada una semana. Quien dice que no, o los apaga en
 * Perfil, no recibe más ofertas. La elección es de cada cuenta, no del móvil.
 */
export type MotivoOferta = "inicio" | "conexion" | "grupo" | "mensaje";

/** Lo guardado: «si», «no» o cuándo se ofrecieron por última vez. */
const clave = (uid: string) => `compostela:avisos:${uid}`;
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

async function miClave() {
  const { data } = (await supabase?.auth.getSession()) ?? {};
  return data?.session ? clave(data.session.user.id) : null;
}

/** Al borrar la cuenta no queda nada suyo en el dispositivo. */
export const olvidarEleccionAvisos = (uid: string) => AsyncStorage.removeItem(clave(uid)).catch(() => {});

/** Recuerda lo que ha elegido la persona y actualiza las pantallas abiertas. */
export async function recordarAvisos(encendidos: boolean) {
  const k = await miClave();
  if (k) await AsyncStorage.setItem(k, encendidos ? "si" : "no").catch(() => {});
  alCambiar.forEach((f) => f());
}

/** Ha dicho que no los quiere en este dispositivo: no se le insiste. */
export async function avisosRechazados() {
  const k = await miClave();
  return !!k && (await AsyncStorage.getItem(k)) === "no";
}

export async function ofrecerAvisos(motivo: MotivoOferta) {
  if (Platform.OS !== "web" || !supabase || oyentes.size === 0) return;
  try {
    const k = await miClave();
    if (!k) return;
    const guardado = await AsyncStorage.getItem(k);
    if (guardado === "no") return;
    const estado = await estadoAvisos(supabase);
    if (estado === "activos" && guardado !== "si") await AsyncStorage.setItem(k, "si");
    if (estado !== "inactivos") return;
    // Esta cuenta ya los tenía (cerró sesión y ha vuelto): sin preguntar. El
    // permiso del navegador no basta: puede ser de otra cuenta o de quien los apagó.
    if (guardado === "si" && Notification.permission === "granted") {
      await activarAvisos(supabase);
      alCambiar.forEach((f) => f());
      return;
    }
    if (Number(guardado) && Date.now() - Number(guardado) < ESPERA_OFERTA_MS) return;
    await AsyncStorage.setItem(k, String(Date.now()));
    oyentes.forEach((f) => f(motivo));
  } catch {
    // Sin avisos no pasa nada: siguen en Chats y en Perfil.
  }
}
