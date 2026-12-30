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
  /** Sus fotos (o la del grupo) no se ven hasta que se resuelva. */
  fotos_ocultas: boolean;
};

export class ErrorModeracion extends Error {}

export async function soyModerador(sb: SupabaseClient): Promise<boolean> {
  const { data } = await sb.rpc("soy_moderador");
  return data === true;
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
