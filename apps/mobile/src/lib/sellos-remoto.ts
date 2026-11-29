import type { SupabaseClient } from "@supabase/supabase-js";

/** Etapas selladas de una ruta (tu credencial). Solo las tuyas: lo asegura la RLS. */
export async function misSellos(sb: SupabaseClient, rutaId: string): Promise<number[]> {
  const { data, error } = await sb.from("sellos").select("etapa").eq("ruta_id", rutaId);
  if (error || !data) return [];
  return data.map((s: { etapa: number }) => s.etapa);
}
