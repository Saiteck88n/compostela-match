import {
  MAX_DETALLE_DENUNCIA,
  MAX_MENSAJE,
  type MotivoDenuncia,
  tr,
  trServidor,
} from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisar } from "./avisos-push";

/**
 * Chat 1 a 1. Toda la seguridad (solo conexiones vigentes, bloqueos, límites
 * anti-spam) está en las funciones de la base de datos.
 */

export type Mensaje = {
  id: number;
  mio: boolean;
  texto: string;
  creado_en: string;
  leido: boolean;
};

export class ErrorChat extends Error {}


/** Se construye al usarlo, para que salga en el idioma actual. */
const errores = (): Record<string, string> => ({
  "42501": tr("Ya no podéis escribiros."),
  "23514": tr("El mensaje tiene que tener entre 1 y 1000 caracteres."),
  P0001: tr("Vas muy rápido. Espera un poco antes de seguir escribiendo."),
});

function fallo(codigo: string | undefined, porDefecto: string): never {
  throw new ErrorChat((codigo && errores()[codigo]) || porDefecto);
}

/** Últimos mensajes, del más nuevo al más antiguo. No los marca como leídos. */
export async function leerConversacion(sb: SupabaseClient, con: string): Promise<Mensaje[]> {
  const { data, error } = await sb.rpc("conversacion", { p_con: con, p_limite: 50 });
  if (error) fallo(error.code, tr("No se ha podido cargar la conversación."));
  return (data ?? []) as Mensaje[];
}

/** Marca como leídos los recibidos hasta `hasta` (solo con la pantalla visible). */
export async function marcarLeidos(sb: SupabaseClient, con: string, hasta: number) {
  await sb.rpc("marcar_leidos", { p_con: con, p_hasta: hasta });
}

/** Nombre de la conexión, servido por la base de datos (nunca por la URL). */
export async function nombreConexion(sb: SupabaseClient, con: string): Promise<string | null> {
  const { data } = await sb.rpc("nombre_conexion", { p_con: con });
  return typeof data === "string" ? data : null;
}

export async function enviarMensaje(sb: SupabaseClient, a: string, texto: string) {
  const { error } = await sb.rpc("enviar_mensaje", { p_a: a, p_texto: texto.slice(0, MAX_MENSAJE) });
  // Los avisos del servidor (ritmo, mensajes sin respuesta) llegan traducidos.
  if (error?.code === "P0001" && error.message) throw new ErrorChat(trServidor(error.message));
  if (error) fallo(error.code, tr("No se ha podido enviar. Comprueba tu conexión."));
  avisar(sb, { tipo: "mensaje", otro: a });
}

/** Mensajes sin leer por persona. */
export async function sinLeer(sb: SupabaseClient): Promise<Record<string, number>> {
  const { data, error } = await sb.rpc("sin_leer");
  if (error) return {};
  return Object.fromEntries(((data ?? []) as { de_id: string; cuantos: number }[]).map((f) => [f.de_id, Number(f.cuantos)]));
}

export async function denunciarMensaje(sb: SupabaseClient, id: number, motivo: MotivoDenuncia, detalle: string) {
  const { error } = await sb.rpc("denunciar_mensaje", {
    p_mensaje: id,
    p_motivo: motivo,
    p_detalle: detalle.trim().slice(0, MAX_DETALLE_DENUNCIA),
  });
  if (error) {
    if (error.code === "23505") throw new ErrorChat(tr("Ya habías denunciado a esta persona. Lo estamos revisando."));
    fallo(error.code, tr("No se ha podido enviar la denuncia."));
  }
  avisar(sb, { tipo: "denuncia" });
}

export type UltimoMensaje = { mio: boolean; texto: string; creado_en: string };

/** El último mensaje de cada conversación (para la lista de Chats). */
export async function ultimosMensajes(sb: SupabaseClient): Promise<Record<string, UltimoMensaje>> {
  const { data, error } = await sb.rpc("ultimos_mensajes");
  if (error || !Array.isArray(data)) return {};
  return Object.fromEntries(
    (data as ({ con: string } & UltimoMensaje)[]).map((f) => [f.con, { mio: f.mio, texto: f.texto, creado_en: f.creado_en }]),
  );
}
