import { tr, trServidor } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";

/** «Hoy estoy en…»: la etapa en la que estás hoy (nunca GPS). */

export class ErrorHoy extends Error {}

/** Mi etapa de hoy, o null si no la he marcado hoy (el día lo decide el servidor). */
export async function miEtapaHoy(sb: SupabaseClient): Promise<number | null> {
  const { data } = await sb.rpc("mi_etapa_hoy");
  return typeof data === "number" ? data : null;
}

export async function marcarEtapaHoy(sb: SupabaseClient, etapa: number | null) {
  const { error } = await sb.rpc("marcar_etapa_hoy", { p_etapa: etapa });
  if (error) {
    if (error.code === "P0001" && error.message) throw new ErrorHoy(trServidor(error.message));
    throw new ErrorHoy(tr("No se ha podido guardar tu etapa. Inténtalo de nuevo."));
  }
}
