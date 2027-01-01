import {
  VERSION_LEGAL,
  filaAPerfil,
  mensajeErrorPerfil,
  motivoEsSensible,
  perfilAFila,
  rutaFotoPerfil,
  type PerfilFila,
  type PerfilUsuario,
  type TipoConsentimiento,
  tr,
  trServidor,
} from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { borrarMisSelfies } from "./verificacion-remoto";
import { randomUUID } from "expo-crypto";

/**
 * Operaciones del perfil contra Supabase. Todas pasan por las políticas RLS:
 * la app solo puede leer y escribir lo del usuario con sesión.
 */

export class ErrorPerfil extends Error {}

const BUCKET = "fotos";
/** Las URLs firmadas de la foto propia caducan en una hora. */
const VIDA_URL_FOTO = 60 * 60;

export function bytesDesdeDataUrl(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

export async function urlFoto(sb: SupabaseClient, path: string | null): Promise<string> {
  if (!path) return "";
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, VIDA_URL_FOTO);
  return data?.signedUrl ?? "";
}

/** Vuelve a firmar la URL de la foto actual (las firmadas caducan). */
export async function renovarUrlFoto(sb: SupabaseClient, uid: string): Promise<string> {
  const { data } = await sb.from("perfiles").select("foto_path").eq("id", uid).maybeSingle<{ foto_path: string | null }>();
  return urlFoto(sb, data?.foto_path ?? null);
}

/** Perfil del usuario con sesión, o null si aún no lo ha creado. */
export async function cargarPerfil(sb: SupabaseClient, uid: string): Promise<PerfilUsuario | null> {
  const { data, error } = await sb.from("perfiles").select("*").eq("id", uid).maybeSingle<PerfilFila>();
  if (error) throw new ErrorPerfil(mensajeErrorPerfil(error.code));
  if (!data) return null;
  return filaAPerfil(data, await urlFoto(sb, data.foto_path));
}

async function registrarConsentimiento(
  sb: SupabaseClient,
  uid: string,
  tipo: TipoConsentimiento,
  aceptado: boolean,
) {
  const { error } = await sb
    .from("consentimientos")
    .insert({ usuario_id: uid, tipo, version: VERSION_LEGAL, aceptado });
  if (error)
    throw new ErrorPerfil(error.code === "P0001" && error.message ? trServidor(error.message) : mensajeErrorPerfil(error.code));
}

/**
 * Guarda el perfil completo (alta o edición). Si la foto es nueva (data URL)
 * se sube primero; si ya es una URL del servidor, se conserva la que hay.
 */
export async function guardarPerfilRemoto(
  sb: SupabaseClient,
  uid: string,
  p: PerfilUsuario,
  opciones: { aceptaLegal?: boolean; aceptaSensible?: boolean } = {},
): Promise<PerfilUsuario> {
  if (opciones.aceptaLegal) {
    await registrarConsentimiento(sb, uid, "terminos", true);
    await registrarConsentimiento(sb, uid, "privacidad", true);
  }
  // El consentimiento sensible va antes que el dato: la base de datos lo exige.
  if (motivoEsSensible(p.motivo) && opciones.aceptaSensible) {
    await registrarConsentimiento(sb, uid, "datos_sensibles", true);
  }

  // Foto nueva: nombre aleatorio (un enlace a la antigua nunca sirve la nueva).
  let fotoNueva: string | null = null;
  if (p.foto.startsWith("data:")) {
    fotoNueva = rutaFotoPerfil(uid, randomUUID());
    const { error } = await sb.storage
      .from(BUCKET)
      .upload(fotoNueva, bytesDesdeDataUrl(p.foto), { contentType: "image/jpeg", upsert: false });
    if (error) throw new ErrorPerfil(tr("No se ha podido subir la foto. Inténtalo de nuevo."));
  }

  // Nada de upsert: la base de datos no deja actualizar la columna `id` (ni
  // siquiera con su mismo valor), así que primero intentamos actualizar y, si
  // aún no hay perfil, lo creamos. Sin foto nueva, la ruta guardada no se toca.
  const { foto_path: _sinFoto, ...sinFoto } = perfilAFila(p, fotoNueva);
  const cambios = fotoNueva ? { ...sinFoto, foto_path: fotoNueva } : sinFoto;

  const anterior = await sb.from("perfiles").select("foto_path").eq("id", uid).maybeSingle<{ foto_path: string | null }>();
  if (anterior.error) throw new ErrorPerfil(mensajeErrorPerfil(anterior.error.code));

  let guardada: PerfilFila;
  if (anterior.data) {
    const r = await sb.from("perfiles").update(cambios).eq("id", uid).select("*").single<PerfilFila>();
    if (r.error) {
      if (fotoNueva) await sb.storage.from(BUCKET).remove([fotoNueva]);
      throw new ErrorPerfil(
        r.error.code === "P0001" && r.error.message ? trServidor(r.error.message) : mensajeErrorPerfil(r.error.code),
      );
    }
    guardada = r.data;
  } else {
    const r = await sb.from("perfiles").insert({ id: uid, ...cambios }).select("*").single<PerfilFila>();
    if (r.error) {
      if (fotoNueva) await sb.storage.from(BUCKET).remove([fotoNueva]);
      throw new ErrorPerfil(
        r.error.code === "P0001" && r.error.message ? trServidor(r.error.message) : mensajeErrorPerfil(r.error.code),
      );
    }
    guardada = r.data;
  }

  // Con la foto nueva ya guardada, la antigua sobra: se borra.
  const vieja = anterior.data?.foto_path;
  if (fotoNueva && vieja && vieja !== fotoNueva) {
    await sb.storage.from(BUCKET).remove([vieja]);
  }
  return filaAPerfil(guardada, await urlFoto(sb, guardada.foto_path));
}

/** Retira el consentimiento sensible: la base de datos borra el dato. */
export async function retirarConsentimientoSensible(sb: SupabaseClient, uid: string) {
  await registrarConsentimiento(sb, uid, "datos_sensibles", false);
}

/**
 * Derecho de supresión: borra todas las fotos y la cuenta (perfil y
 * consentimientos caen en cascada en la base de datos) y cierra la sesión.
 * Si no se pueden borrar las fotos, no se borra la cuenta: no deben quedar
 * fotos huérfanas que la persona ya no podría eliminar.
 */
export async function borrarCuenta(sb: SupabaseClient, uid: string) {
  const fallo = new ErrorPerfil(tr("No se ha podido borrar la cuenta. Comprueba tu conexión e inténtalo de nuevo."));
  const lista = await sb.storage.from(BUCKET).list(uid, { limit: 100 });
  if (lista.error) throw fallo;
  const rutas = (lista.data ?? []).map((f) => `${uid}/${f.name}`);
  if (rutas.length > 0) {
    const { error } = await sb.storage.from(BUCKET).remove(rutas);
    if (error) throw fallo;
  }
  if (!(await borrarMisSelfies(sb, uid))) throw fallo;
  const { error } = await sb.rpc("borrar_mi_cuenta");
  if (error) throw fallo;
  await sb.auth.signOut({ scope: "local" });
}

/** Derecho de acceso y portabilidad: todos los datos propios en JSON. */
export async function exportarDatos(sb: SupabaseClient): Promise<string> {
  const { data, error } = await sb.rpc("exportar_mis_datos");
  if (error) throw new ErrorPerfil(tr("No se han podido exportar los datos."));
  return JSON.stringify(data, null, 2);
}

/** Si sale o no al filtrar por hombre o mujer. Se guarda solo cuando la persona lo elige. */
export async function guardarFiltroGenero(sb: SupabaseClient, uid: string, salir: boolean) {
  const { error } = await sb.from("perfiles").update({ en_filtro_genero: salir }).eq("id", uid);
  if (error) throw new ErrorPerfil(mensajeErrorPerfil(error.code));
}
