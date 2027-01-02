import { MAX_RECLAMACION, tr, type Medida } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisar } from "./avisos-push";

/** Medidas de moderación, reclamaciones y cómo van las denuncias propias. */

export class ErrorMedida extends Error {}

export async function misMedidas(sb: SupabaseClient): Promise<Medida[]> {
  const { data } = await sb.rpc("mis_medidas");
  return (data ?? []) as Medida[];
}

export async function reclamarMedida(sb: SupabaseClient, id: number, texto: string) {
  const { error } = await sb.rpc("reclamar_medida", { p_id: id, p_texto: texto.trim().slice(0, MAX_RECLAMACION) });
  if (error) {
    throw new ErrorMedida(
      error.code === "P0002" ? tr("Esta decisión ya no se puede reclamar.") : tr("No se ha podido enviar. Comprueba tu conexión."),
    );
  }
  avisar(sb, { tipo: "reclamacion" });
}

export async function medidaEntendida(sb: SupabaseClient, id: number) {
  await sb.rpc("medida_entendida", { p_id: id });
}

export type MiDenuncia = { id: number; motivo: string; creado_en: string; estado: string; revisado_en: string | null };

export async function misDenuncias(sb: SupabaseClient): Promise<MiDenuncia[]> {
  const { data } = await sb.rpc("mis_denuncias");
  return (data ?? []) as MiDenuncia[];
}

// ---------- Moderación ----------

export type ReclamacionPendiente = Pick<Medida, "id" | "tipo" | "motivo" | "estado"> & {
  usuario_id: string;
  usuario: string | null;
  desde: string;
  /** Nulo: nadie ha reclamado, pero el perfil sigue oculto sin ninguna denuncia abierta. */
  texto: string | null;
  /** Se decide en la denuncia, no aquí. */
  con_denuncia: boolean;
  decidi_yo: boolean;
};

export async function reclamacionesPendientes(sb: SupabaseClient): Promise<ReclamacionPendiente[]> {
  const { data, error } = await sb.rpc("reclamaciones_pendientes");
  if (error) throw new ErrorMedida(tr("No se han podido cargar las reclamaciones."));
  return (data ?? []) as ReclamacionPendiente[];
}

export async function resolverMedida(sb: SupabaseClient, id: number, mantener: boolean, respuesta: string) {
  const { error } = await sb.rpc("resolver_medida", { p_id: id, p_mantener: mantener, p_respuesta: respuesta });
  if (error) throw new ErrorMedida(tr("No se ha podido guardar la decisión. Inténtalo de nuevo."));
}
