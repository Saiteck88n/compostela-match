import { tr, trServidor, type CaminoHecho, type NuevoViaje } from "@compostela/core";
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

/** Quita un sello puesto sin querer. Devuelve si se ha podido. */
export async function quitarSello(sb: SupabaseClient, uid: string, rutaId: string, etapa: number): Promise<boolean> {
  const { error } = await sb.from("sellos").delete().eq("usuario_id", uid).eq("ruta_id", rutaId).eq("etapa", etapa);
  return !error;
}

/** Mis viajes anteriores, del más reciente al más antiguo. */
export async function misCaminos(sb: SupabaseClient): Promise<CaminoHecho[]> {
  const { data, error } = await sb
    .from("caminos_hechos")
    .select("id, ruta_id, desde, fecha_inicio, dias, etapas")
    .order("id", { ascending: false });
  return error || !data ? [] : (data as CaminoHecho[]);
}

export async function borrarCamino(sb: SupabaseClient, id: number): Promise<boolean> {
  const { error } = await sb.from("caminos_hechos").delete().eq("id", id);
  return !error;
}

/**
 * Guarda el viaje anterior, vacía la credencial y pone el nuevo, todo a la vez.
 * Devuelve el error, o "" si ha ido bien. Se llama desde el almacén del perfil.
 */
export async function empezarOtroCamino(sb: SupabaseClient, v: NuevoViaje, visible: boolean): Promise<string> {
  const { error } = await sb.rpc("empezar_otro_camino", {
    p_ruta: v.rutaId,
    p_etapa: v.etapa,
    p_fecha: v.fechaInicio || null,
    p_dias: v.dias,
    p_visible: visible,
  });
  if (!error) return "";
  if (error.code === "P0001" && error.message) return trServidor(error.message);
  return tr("No se ha podido guardar. Inténtalo de nuevo.");
}
