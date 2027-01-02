import { tr } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Cola de denuncias para moderadores. Todo lo comprueba la base de datos. */

export type DenunciaPendiente = {
  id: number;
  denunciado_id: string | null;
  usuario: string | null;
  motivo: string;
  detalle: string;
  texto_denunciado: string | null;
  pruebas: string[];
  creado_en: string;
  total_abiertas: number;
  /** Si se denunció la ficha de un grupo: para ver su foto. */
  grupo_id: number | null;
  /** El grupo tenía foto al denunciarlo (puede que ya la hayan quitado). */
  con_foto: boolean;
  /** Se denunciaron sus fotos (o la del grupo): confirmarla las retira. */
  fotos_denunciadas: boolean;
  /** Fotos denunciadas que ya no están: las quitó o las cambió. */
  fotos_faltan: number;
  /** Esas fotos no se ven hasta que se resuelva. */
  fotos_ocultas: boolean;
};

export class ErrorModeracion extends Error {}

export async function soyModerador(sb: SupabaseClient): Promise<boolean> {
  const { data } = await sb.rpc("soy_moderador");
  return data === true;
}

/** Cuántas puede revisar esta cuenta: 0 si no modera o si falla. */
export async function denunciasPorRevisar(sb: SupabaseClient): Promise<number> {
  const { data } = await sb.rpc("denuncias_por_revisar");
  return typeof data === "number" ? data : 0;
}

/** ¿Recibe esta cuenta un correo con cada denuncia? Nulo si no se sabe. */
export async function miAvisoCorreo(sb: SupabaseClient): Promise<boolean | null> {
  const { data } = await sb.rpc("mi_aviso_correo");
  return typeof data === "boolean" ? data : null;
}

export async function cambiarAvisoCorreo(sb: SupabaseClient, activo: boolean) {
  const { error } = await sb.rpc("cambiar_aviso_correo", { p_activo: activo });
  if (error) throw new ErrorModeracion(tr("No se ha podido guardar. Inténtalo de nuevo."));
}

export async function denunciasPendientes(sb: SupabaseClient): Promise<DenunciaPendiente[]> {
  const { data, error } = await sb.rpc("denuncias_pendientes");
  if (error) throw new ErrorModeracion(tr("No se ha podido cargar la cola de denuncias."));
  return (data ?? []) as DenunciaPendiente[];
}

export async function moderar(
  sb: SupabaseClient,
  id: number,
  estado: "confirmada" | "descartada",
  suspender: boolean,
) {
  const { error } = await sb.rpc("moderar_denuncia", { p_id: id, p_estado: estado, p_suspender: suspender });
  if (error) throw new ErrorModeracion(tr("No se ha podido guardar la decisión. Inténtalo de nuevo."));
}

/**
 * Borra los archivos de las fotos retiradas y de las que ya no usa nadie; la
 * base de datos dice cuáles son, de 100 en 100.
 * Devuelve false si queda alguno: se reintenta al abrir la cola.
 */
export async function borrarFotosRetiradas(sb: SupabaseClient): Promise<boolean> {
  try {
    for (let tanda = 0; tanda < 10; tanda++) {
      const { data, error } = await sb.rpc("fotos_por_borrar");
      if (error) return false;
      const rutas = (data ?? []) as string[];
      if (rutas.length === 0) return true;
      const borradas = await sb.storage.from("fotos").remove(rutas);
      // Si ha borrado alguna, se vuelve a pedir la lista (otra persona puede estar limpiando a la vez).
      if (borradas.error || (borradas.data.length === 0 && tanda > 0)) return false;
    }
    return false;
  } catch {
    return false;
  }
}
