import { CERCA_DURA_MS, tr, trServidor, zonaCercana } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { posicionActual } from "./posicion";
import { pedirPermisoUbicacion } from "./sello-automatico";

/**
 * «Gente cerca de mí». El GPS se lee aquí, al pulsar, y no sale del dispositivo:
 * se calcula en qué zona de tu ruta estás y al servidor solo llega ese número.
 * Dura 6 horas y se quita al quitar el filtro.
 */
export class ErrorCerca extends Error {}

export async function activarCerca(sb: SupabaseClient, rutaId: string) {
  if (!(await pedirPermisoUbicacion())) {
    throw new ErrorCerca(tr("Permite la ubicación para esta app y vuelve a intentarlo."));
  }
  let zona: number | null;
  try {
    const { lat, lon } = await posicionActual();
    zona = zonaCercana(rutaId, lat, lon);
  } catch {
    throw new ErrorCerca(tr("No se ha podido saber dónde estás. Comprueba que la ubicación del dispositivo está encendida y vuelve a intentarlo."));
  }
  if (zona === null) throw new ErrorCerca(tr("Estás lejos de tu ruta. Podrás buscar gente cerca cuando estés a menos de 30 km."));
  const { error } = await sb.rpc("marcar_cerca", { p_ruta: rutaId, p_zona: zona });
  if (error) {
    // Si se ha cortado la red, puede haberse activado igual: se intenta quitar.
    if (!error.code) void quitarCerca(sb);
    throw new ErrorCerca(error.code === "P0001" && error.message ? trServidor(error.message) : tr("Algo ha fallado. Inténtalo de nuevo."));
  }
}

/** Hasta cuándo pueden encontrarme (ms), o null si no lo tengo activado. */
export async function cercaHasta(sb: SupabaseClient, uid: string): Promise<number | null> {
  const { data } = await sb.from("perfiles").select("cerca_en").eq("id", uid).maybeSingle<{ cerca_en: string | null }>();
  const hasta = data?.cerca_en ? new Date(data.cerca_en).getTime() + CERCA_DURA_MS : 0;
  return hasta > Date.now() ? hasta : null;
}

/** Borra la zona del servidor. Devuelve si se ha podido (si no, caduca solo). */
export async function quitarCerca(sb: SupabaseClient): Promise<boolean> {
  const { error } = await sb.rpc("marcar_cerca", { p_ruta: null, p_zona: null });
  return !error;
}
