import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { estadoAvisos } from "./avisos-push";
import { supabase } from "./supabase";

/**
 * Ofrecer los avisos en el momento en que tienen sentido (al pedir caminar
 * con alguien, pedir plaza o escribir), en vez de esconderlos en Perfil.
 * Se ofrece una sola vez por dispositivo y solo si se pueden activar.
 * El permiso del navegador se pide al pulsar el botón (un gesto real), no aquí.
 */
export type MotivoOferta = "conexion" | "grupo" | "mensaje";

const CLAVE = "compostela:avisos-ofrecidos";
const oyentes = new Set<(m: MotivoOferta) => void>();

export function alOfrecerAvisos(f: (m: MotivoOferta) => void) {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}

export async function marcarAvisosOfrecidos() {
  await AsyncStorage.setItem(CLAVE, "1").catch(() => {});
}

export async function ofrecerAvisos(motivo: MotivoOferta) {
  if (Platform.OS !== "web" || !supabase || oyentes.size === 0) return;
  try {
    if (await AsyncStorage.getItem(CLAVE)) return;
    if ((await estadoAvisos(supabase)) !== "inactivos") return;
    await marcarAvisosOfrecidos();
    oyentes.forEach((f) => f(motivo));
  } catch {
    // Sin avisos no pasa nada: siguen en Perfil.
  }
}
