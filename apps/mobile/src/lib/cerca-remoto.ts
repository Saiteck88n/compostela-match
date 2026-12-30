import { tr, trServidor, tramoCercano } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { posicionActual } from "./posicion";
import { pedirPermisoUbicacion } from "./sello-automatico";

/**
 * «Gente cerca de mí». El GPS se lee aquí, al pulsar, y no sale del dispositivo:
 * se calcula en qué tramo de tu ruta estás y al servidor solo llega ese número.
 * Dura 6 horas y se quita al quitar el filtro.
 */
export class ErrorCerca extends Error {}

export async function activarCerca(sb: SupabaseClient, rutaId: string) {
  if (!(await pedirPermisoUbicacion())) {
    throw new ErrorCerca(tr("Permite la ubicación para esta app y vuelve a intentarlo."));
  }
  let tramo: number | null;
  try {
    const { lat, lon } = await posicionActual();
    tramo = tramoCercano(rutaId, lat, lon);
  } catch {
    throw new ErrorCerca(tr("No se ha podido saber dónde estás. Comprueba que la ubicación del dispositivo está encendida y vuelve a intentarlo."));
  }
  if (tramo === null) throw new ErrorCerca(tr("Estás lejos de tu ruta. Podrás buscar gente cerca cuando estés a menos de 30 km."));
  const { error } = await sb.rpc("marcar_cerca", { p_ruta: rutaId, p_tramo: tramo });
  if (error) {
    throw new ErrorCerca(error.code === "P0001" && error.message ? trServidor(error.message) : tr("Algo ha fallado. Inténtalo de nuevo."));
  }
}

/** Borra el tramo del servidor. Devuelve si se ha podido (si no, caduca solo). */
export async function quitarCerca(sb: SupabaseClient): Promise<boolean> {
  const { error } = await sb.rpc("marcar_cerca", { p_ruta: null, p_tramo: null });
  return !error;
}
