import { hoyISO, tr, trServidor } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisar } from "./avisos-push";
import { copiaSiSinRed, guardarCopia } from "./sin-conexion";

/** «Hoy estoy en…»: la etapa en la que estás hoy (nunca GPS). */

export class ErrorHoy extends Error {}

/** Mi etapa de hoy, o null si no la he marcado hoy (el día lo decide el servidor). */
export async function miEtapaHoy(sb: SupabaseClient): Promise<number | null> {
  const { data, error } = await sb.rpc("mi_etapa_hoy");
  // Sin red: la última que se vio (modo sin conexión), solo si es de hoy.
  if (error) {
    const c = copiaSiSinRed<{ dia: string; etapa: number | null }>("etapa-hoy", error);
    return c && c.dia === hoyISO() ? c.etapa : null;
  }
  const etapa = typeof data === "number" ? data : null;
  guardarCopia("etapa-hoy", { dia: hoyISO(), etapa });
  return etapa;
}

export async function marcarEtapaHoy(sb: SupabaseClient, etapa: number | null) {
  const { error } = await sb.rpc("marcar_etapa_hoy", { p_etapa: etapa });
  if (error) {
    if (error.code === "P0001" && error.message) throw new ErrorHoy(trServidor(error.message));
    throw new ErrorHoy(tr("No se ha podido guardar tu etapa. Inténtalo de nuevo."));
  }
  // Aviso de actividad (sin nombre) a quien camina hoy la misma etapa.
  if (etapa !== null) avisar(sb, { tipo: "etapa" });
}

/**
 * Cuántos peregrinos hay hoy en cada etapa de mi ruta (sin contarme). El
 * servidor solo da etapas con 3 o más personas y por tramos (3, 4, 5, 10…, 50).
 */
export async function peregrinosHoyPorEtapa(sb: SupabaseClient): Promise<Map<number, number>> {
  const { data, error } = await sb.rpc("peregrinos_hoy_por_etapa");
  if (error || !Array.isArray(data)) return new Map();
  return new Map((data as { etapa: number; cuantos: number }[]).map((f) => [Number(f.etapa), Number(f.cuantos)]));
}
