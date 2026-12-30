import { MAX_FOTOS_EXTRA, rutaFotoPerfil, tr } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "expo-crypto";
import { ErrorPerfil, bytesDesdeDataUrl, urlFoto } from "./perfil-remoto";

/** Mis fotos de más (la principal va en el perfil). */
export type FotoExtra = { orden: number; ruta: string; url: string };

export async function misFotosExtra(sb: SupabaseClient, uid: string): Promise<FotoExtra[]> {
  const { data, error } = await sb.from("perfil_fotos").select("orden, foto_path").eq("usuario_id", uid).order("orden");
  if (error) throw new ErrorPerfil(tr("No se han podido cargar tus fotos."));
  return Promise.all((data as { orden: number; foto_path: string }[]).map(async (f) => ({ orden: f.orden, ruta: f.foto_path, url: await urlFoto(sb, f.foto_path) })));
}

export async function anadirFotoExtra(sb: SupabaseClient, uid: string, dataUrl: string, ocupados: number[]) {
  const orden = Array.from({ length: MAX_FOTOS_EXTRA }, (_, i) => i + 1).find((n) => !ocupados.includes(n));
  if (!orden) throw new ErrorPerfil(tr("Ya tienes todas las fotos que caben."));
  const ruta = rutaFotoPerfil(uid, randomUUID());
  const fallo = new ErrorPerfil(tr("No se ha podido subir la foto. Inténtalo de nuevo."));
  const subida = await sb.storage.from("fotos").upload(ruta, bytesDesdeDataUrl(dataUrl), { contentType: "image/jpeg", upsert: false });
  if (subida.error) {
    // Puede haber llegado aunque se perdiera la respuesta: que no quede suelta.
    await sb.storage.from("fotos").remove([ruta]);
    throw fallo;
  }
  const { error } = await sb.from("perfil_fotos").insert({ usuario_id: uid, orden, foto_path: ruta });
  if (error) {
    await sb.storage.from("fotos").remove([ruta]);
    throw fallo;
  }
}

export async function quitarFotoExtra(sb: SupabaseClient, uid: string, f: FotoExtra) {
  // Primero el fichero: si falla, sigue en la lista y se puede volver a intentar.
  const fichero = await sb.storage.from("fotos").remove([f.ruta]);
  const { error } = fichero.error ? fichero : await sb.from("perfil_fotos").delete().eq("usuario_id", uid).eq("orden", f.orden);
  if (error) throw new ErrorPerfil(tr("No se ha podido quitar la foto. Inténtalo de nuevo."));
}
