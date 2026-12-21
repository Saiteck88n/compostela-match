import { quedadaVigente, tr, trServidor } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { copiaSiSinRed, guardarCopia } from "./sin-conexion";

/** Quedadas: sitio, día y hora para caminar o tomar algo, en un chat o un grupo. */

export class ErrorQuedada extends Error {}

export type Quedada = {
  id: number;
  mia: boolean;
  creador: string;
  lugar: string;
  cuando: string;
  nota: string;
  /** true = voy, false = no puedo, null = sin responder. */
  mi_respuesta: boolean | null;
  van: string[];
  no_pueden: number;
};

export type MiQuedada = {
  id: number;
  lugar: string;
  cuando: string;
  con_id: string | null;
  con: string | null;
  grupo_id: number | null;
  grupo: string | null;
};

export type Donde = { con: string } | { grupo: number };

function fallo(error: { code?: string; message?: string }, porDefecto: string): never {
  if (error.code === "P0001" && error.message) throw new ErrorQuedada(trServidor(error.message));
  if (error.code === "42501") throw new ErrorQuedada(tr("Esa quedada ya no está disponible."));
  throw new ErrorQuedada(porDefecto);
}

const params = (d: Donde) => ("con" in d ? { p_con: d.con, p_grupo: null } : { p_con: null, p_grupo: d.grupo });

export async function quedadasDe(sb: SupabaseClient, d: Donde): Promise<Quedada[]> {
  const { data, error } = await sb.rpc("quedadas_de", params(d));
  if (error) return [];
  return (data ?? []) as Quedada[];
}

export async function proponerQuedada(sb: SupabaseClient, d: Donde, lugar: string, cuando: Date, nota: string) {
  const { error } = await sb.rpc("proponer_quedada", {
    ...params(d),
    p_lugar: lugar.trim().slice(0, 80),
    p_cuando: cuando.toISOString(),
    p_nota: nota.trim().slice(0, 140),
  });
  if (error) fallo(error, tr("No se ha podido proponer la quedada."));
}

export async function responderQuedada(sb: SupabaseClient, id: number, voy: boolean) {
  const { error } = await sb.rpc("responder_quedada", { p_id: id, p_voy: voy });
  if (error) fallo(error, tr("No se ha podido responder."));
}

export async function cancelarQuedada(sb: SupabaseClient, id: number) {
  const { error } = await sb.rpc("cancelar_quedada", { p_id: id });
  if (error) fallo(error, tr("No se ha podido cancelar."));
}

/** Respuestas de otras personas que aún no has visto: por conexión y por grupo. */
export type RespuestasSinVer = { chats: Record<string, number>; grupos: Record<number, number>; total: number };

export const SIN_RESPUESTAS: RespuestasSinVer = { chats: {}, grupos: {}, total: 0 };

/** Es un extra de la lista: si falla, sencillamente no sale el icono. */
export async function respuestasSinVer(sb: SupabaseClient): Promise<RespuestasSinVer> {
  const { data, error } = await sb.rpc("respuestas_sin_ver");
  if (error) return SIN_RESPUESTAS;
  const r: RespuestasSinVer = { chats: {}, grupos: {}, total: 0 };
  for (const f of (data ?? []) as { con_id: string | null; grupo_id: number | null; cuantas: number }[]) {
    if (f.con_id) r.chats[f.con_id] = f.cuantas;
    else if (f.grupo_id !== null) r.grupos[f.grupo_id] = f.cuantas;
    r.total += f.cuantas;
  }
  return r;
}

export async function marcarRespuestasVistas(sb: SupabaseClient, d: Donde) {
  await sb.rpc("marcar_respuestas_vistas", params(d));
}

export async function misQuedadas(sb: SupabaseClient): Promise<MiQuedada[]> {
  const { data, error } = await sb.rpc("mis_quedadas");
  // Sin red: las que se vieron por última vez (modo sin conexión).
  if (error) return (copiaSiSinRed<MiQuedada[]>("quedadas", error) ?? []).filter((q) => quedadaVigente(q));
  const lista = (data ?? []) as MiQuedada[];
  guardarCopia("quedadas", lista);
  return lista;
}
