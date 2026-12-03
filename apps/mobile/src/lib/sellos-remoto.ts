import type { SupabaseClient } from "@supabase/supabase-js";
import { copiaSiSinRed, guardarCopia } from "./sin-conexion";

/** Etapas selladas de una ruta (tu credencial). Solo las tuyas: lo asegura la RLS. */
export async function misSellos(sb: SupabaseClient, rutaId: string): Promise<number[]> {
  const { data, error } = await sb.from("sellos").select("etapa").eq("ruta_id", rutaId);
  // Sin red: la copia guardada en el dispositivo (modo sin conexión).
  if (error || !data) return copiaSiSinRed<number[]>(`sellos:${rutaId}`, error) ?? [];
  const etapas = data.map((s: { etapa: number }) => s.etapa);
  guardarCopia(`sellos:${rutaId}`, etapas);
  return etapas;
}
