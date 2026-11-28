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
} from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Operaciones del perfil contra Supabase. Todas pasan por las políticas RLS:
 * la app solo puede leer y escribir lo del usuario con sesión.
 */

export class ErrorPerfil extends Error {}

const BUCKET = "fotos";
/** Las URLs firmadas caducan: nadie puede reutilizar un enlace a una foto. */
const VIDA_URL_FOTO = 60 * 60;

function bytesDesdeDataUrl(dataUrl: string): Uint8Array {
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
  if (error) throw new ErrorPerfil(mensajeErrorPerfil(error.code));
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

  let fotoPath: string | null = null;
  if (p.foto.startsWith("data:")) {
    fotoPath = rutaFotoPerfil(uid);
    const { error } = await sb.storage
      .from(BUCKET)
      .upload(fotoPath, bytesDesdeDataUrl(p.foto), { contentType: "image/jpeg", upsert: true });
    if (error) throw new ErrorPerfil("No se ha podido subir la foto. Inténtalo de nuevo.");
  } else if (p.foto) {
    fotoPath = rutaFotoPerfil(uid);
  }

  // Nada de upsert: la base de datos no deja actualizar la columna `id` (ni
  // siquiera con su mismo valor), así que primero intentamos actualizar y, si
  // aún no hay perfil, lo creamos.
  const fila = perfilAFila(p, fotoPath);
  const actualizado = await sb
    .from("perfiles")
    .update(fila)
    .eq("id", uid)
    .select("*")
    .maybeSingle<PerfilFila>();
  if (actualizado.error) throw new ErrorPerfil(mensajeErrorPerfil(actualizado.error.code));

  let guardada = actualizado.data;
  if (!guardada) {
    const creado = await sb
      .from("perfiles")
      .insert({ id: uid, ...fila })
      .select("*")
      .single<PerfilFila>();
    if (creado.error) throw new ErrorPerfil(mensajeErrorPerfil(creado.error.code));
    guardada = creado.data;
  }
  return filaAPerfil(guardada, await urlFoto(sb, guardada.foto_path));
}

/** Retira el consentimiento sensible: la base de datos borra el dato. */
export async function retirarConsentimientoSensible(sb: SupabaseClient, uid: string) {
  await registrarConsentimiento(sb, uid, "datos_sensibles", false);
}

/**
 * Derecho de supresión: borra la foto y la cuenta (perfil y consentimientos
 * caen en cascada en la base de datos) y cierra la sesión.
 */
export async function borrarCuenta(sb: SupabaseClient, uid: string) {
  await sb.storage.from(BUCKET).remove([rutaFotoPerfil(uid)]);
  const { error } = await sb.rpc("borrar_mi_cuenta");
  if (error) throw new ErrorPerfil("No se ha podido borrar la cuenta. Inténtalo de nuevo.");
  await sb.auth.signOut({ scope: "local" });
}

/** Derecho de acceso y portabilidad: todos los datos propios en JSON. */
export async function exportarDatos(sb: SupabaseClient): Promise<string> {
  const { data, error } = await sb.rpc("exportar_mis_datos");
  if (error) throw new ErrorPerfil("No se han podido exportar los datos.");
  return JSON.stringify(data, null, 2);
}
