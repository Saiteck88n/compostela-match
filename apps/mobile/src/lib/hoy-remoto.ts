import type { SupabaseClient } from "@supabase/supabase-js";

/** «Hoy estoy en…»: la etapa en la que estás hoy (nunca GPS). */

export class ErrorHoy extends Error {}

/** Mi etapa de hoy, o null si no la he marcado hoy. */
export async function miEtapaHoy(sb: SupabaseClient, uid: string): Promise<number | null> {
  const { data } = await sb
    .from("perfiles")
    .select("etapa_hoy, etapa_hoy_dia")
    .eq("id", uid)
    .maybeSingle<{ etapa_hoy: number | null; etapa_hoy_dia: string | null }>();
  if (!data?.etapa_hoy || !data.etapa_hoy_dia) return null;
  // Se compara con la fecha del servidor en UTC; un desfase de horas solo
  // hace que la marca de ayer se vea hasta que el servidor cambie de día.
  return data.etapa_hoy_dia === new Date().toISOString().slice(0, 10) ? data.etapa_hoy : null;
}

export async function marcarEtapaHoy(sb: SupabaseClient, etapa: number | null) {
  const { error } = await sb.rpc("marcar_etapa_hoy", { p_etapa: etapa });
  if (error) {
    if (error.code === "P0001" && error.message) throw new ErrorHoy(error.message);
    throw new ErrorHoy("No se ha podido guardar tu etapa. Inténtalo de nuevo.");
  }
}
