import { trServidor, tr } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Perfil verificado: selfie con un gesto que elige el servidor, revisado por
 * moderación y borrado al decidir. Todo lo comprueba la base de datos.
 */
const BUCKET = "verificaciones";

export class ErrorVerificacion extends Error {}

export type MiVerificacion = {
  verificado: boolean;
  estado: "preparando" | "pendiente" | "aprobada" | "rechazada" | "caducada" | null;
  gesto: string | null;
};

function fallo(error: { code?: string; message?: string } | null, porDefecto: string): never {
  if (error?.code === "P0001" && error.message) throw new ErrorVerificacion(trServidor(error.message));
  throw new ErrorVerificacion(porDefecto);
}

export async function miVerificacion(sb: SupabaseClient): Promise<MiVerificacion | null> {
  const { data, error } = await sb.rpc("mi_verificacion");
  if (error || !data) return null;
  return data as MiVerificacion;
}

export async function empezarVerificacion(sb: SupabaseClient): Promise<string> {
  const { data, error } = await sb.rpc("empezar_verificacion");
  if (error || typeof data !== "string") fallo(error, tr("No se ha podido empezar la verificación."));
  return data as string;
}

function bytes(dataUrl: string): Uint8Array {
  const binario = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const b = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) b[i] = binario.charCodeAt(i);
  return b;
}

/** Sube el selfie (JPEG sin metadatos) y lo deja en revisión. */
export async function enviarSelfie(sb: SupabaseClient, uid: string, dataUrl: string) {
  const ruta = `${uid}/${Date.now()}.jpg`;
  const { error: errSubida } = await sb.storage.from(BUCKET).upload(ruta, bytes(dataUrl), {
    contentType: "image/jpeg",
    upsert: false,
  });
  if (errSubida) throw new ErrorVerificacion(tr("No se ha podido subir el selfie. Inténtalo de nuevo."));
  const { error } = await sb.rpc("enviar_verificacion", { p_selfie: ruta });
  if (error) {
    await sb.storage.from(BUCKET).remove([ruta]);
    fallo(error, tr("No se ha podido enviar el selfie. Inténtalo de nuevo."));
  }
}

/** Ids verificados de una lista (solo de quien puedes ver). */
export async function verificadosDe(sb: SupabaseClient, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data, error } = await sb.rpc("verificados", { p_ids: ids.slice(0, 50) });
  if (error || !Array.isArray(data)) return new Set();
  return new Set(data as string[]);
}

/** Al borrar la cuenta: los selfies que queden (Supabase no los borra con SQL). */
export async function borrarMisSelfies(sb: SupabaseClient, uid: string): Promise<boolean> {
  // Se borra por tandas hasta vaciar la carpeta (como mucho 20 vueltas).
  for (let vuelta = 0; vuelta < 20; vuelta++) {
    const lista = await sb.storage.from(BUCKET).list(uid, { limit: 100 });
    if (lista.error) return false;
    const rutas = (lista.data ?? []).map((f) => `${uid}/${f.name}`);
    if (rutas.length === 0) return true;
    if ((await sb.storage.from(BUCKET).remove(rutas)).error) return false;
  }
  return false;
}

// ---------- Moderación ----------

export type VerificacionPendiente = {
  id: number;
  usuario_id: string;
  usuario: string;
  gesto: string;
  selfie_path: string | null;
  foto_path: string | null;
  creado_en: string;
};

/** Al abrir la cola: borra los selfies que ya no hacen falta (huérfanos o caducados). */
export async function limpiarSelfies(sb: SupabaseClient): Promise<void> {
  const { data, error } = await sb.rpc("selfies_para_borrar");
  if (error || !Array.isArray(data) || data.length === 0) return;
  await sb.storage.from(BUCKET).remove(data as string[]);
}

export async function verificacionesPendientes(sb: SupabaseClient): Promise<VerificacionPendiente[]> {
  const { data, error } = await sb.rpc("verificaciones_pendientes");
  if (error) throw new ErrorVerificacion(tr("No se ha podido cargar la cola de verificaciones."));
  return (data ?? []) as VerificacionPendiente[];
}

/** URLs firmadas (5 min) del selfie y de la foto de perfil, para comparar. */
export async function urlsParaRevisar(sb: SupabaseClient, v: VerificacionPendiente) {
  const firmar = async (bucket: string, ruta: string | null) =>
    ruta ? ((await sb.storage.from(bucket).createSignedUrl(ruta, 300)).data?.signedUrl ?? "") : "";
  return { selfie: await firmar(BUCKET, v.selfie_path), foto: await firmar("fotos", v.foto_path) };
}

/** Decide y borra el selfie. */
export async function resolverVerificacion(sb: SupabaseClient, id: number, aprobar: boolean) {
  const { data, error } = await sb.rpc("resolver_verificacion", { p_id: id, p_aprobar: aprobar });
  if (error) fallo(error, tr("No se ha podido guardar la decisión. Inténtalo de nuevo."));
  if (typeof data === "string" && data) {
    const { error: e } = await sb.storage.from(BUCKET).remove([data]);
    if (e) throw new ErrorVerificacion(tr("Decisión guardada, pero el selfie no se ha borrado. Avisa al equipo."));
  }
}
