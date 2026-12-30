import {
  MAX_DETALLE_DENUNCIA,
  filtroAParametros,
  type Conexion,
  type FiltroPersonas,
  type MotivoDenuncia,
  type TarjetaDescubrir,
  tr,
  type RecuentoRuta,
} from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { urlServidor } from "./supabase";
import { avisar } from "./avisos-push";

/**
 * Descubrir con datos reales. Toda la lógica de quién ve a quién (visibilidad,
 * bloqueos, moderación, edad por tramos) está en la base de datos; aquí solo
 * se llama a sus funciones.
 */

export class ErrorDescubrir extends Error {}

/** Se construye al usarlo, para que salga en el idioma actual. */
const errores = (): Record<string, string> => ({
  "42501": tr("Ese perfil ya no está disponible."),
  "23505": tr("Ya habías denunciado a esta persona. Lo estamos revisando."),
  P0001: tr("Has enviado muchas denuncias hoy. Si es urgente, llama al 112."),
});

function fallo(codigo: string | undefined, porDefecto: string): never {
  throw new ErrorDescubrir((codigo && errores()[codigo]) || porDefecto);
}

export async function cargarDescubrir(sb: SupabaseClient, filtro: FiltroPersonas): Promise<TarjetaDescubrir[]> {
  const { data, error } = await sb.rpc("descubrir_perfiles", { p_limite: 30, ...filtroAParametros(filtro) });
  if (error) fallo(error.code, tr("No se ha podido cargar Descubre. Comprueba tu conexión."));
  return (data ?? []) as TarjetaDescubrir[];
}

/** URLs firmadas (10 minutos) de las fotos que se pueden ver, por id. */
/** Cuántas personas hay en tu ruta y cuántas coinciden con tus fechas (sin bots). */
export async function recuentoRuta(sb: SupabaseClient): Promise<RecuentoRuta | null> {
  const { data, error } = await sb.rpc("recuento_ruta");
  if (error || !Array.isArray(data) || !data[0]) return null;
  return data[0] as RecuentoRuta;
}

export const fotosDe = (sb: SupabaseClient, ids: string[]) => pedirFotos(sb, "fotos", ids);

/** Lo mismo para las fotos de los grupos de los que soy miembro, por id de grupo. */
export const fotosDeGrupos = (sb: SupabaseClient, ids: number[]): Promise<Record<number, string>> =>
  pedirFotos(sb, "grupos", ids);

/** Las fotos de más de una persona, en orden y sin la principal. */
export async function masFotosDe(sb: SupabaseClient, id: string): Promise<string[]> {
  const g = await pedirFotos(sb, "galeria", [id]);
  return Object.keys(g).map(Number).filter((n) => n > 0).sort((a, b) => a - b).map((n) => g[n]);
}

/** Todas, con la principal delante (moderación). */
export async function galeriaDe(sb: SupabaseClient, id: string): Promise<string[]> {
  const g = await pedirFotos(sb, "galeria", [id]);
  return Object.keys(g).map(Number).sort((a, b) => a - b).map((n) => g[n]);
}

async function pedirFotos(
  sb: SupabaseClient,
  de: "fotos" | "grupos" | "galeria",
  ids: (string | number)[],
): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data, error } = await sb.functions.invoke<Partial<Record<"fotos" | "grupos" | "galeria", Record<string, string>>>>("fotos", {
    body: de === "fotos" ? { ids } : de === "grupos" ? { grupos: ids } : { galeria: ids[0] },
  });
  // Sin fotos la app sigue funcionando (se muestra la inicial). Avisamos en
  // consola (sin datos personales) para poder diagnosticarlo.
  if (error || !data) {
    console.warn("fotos: no disponibles", error?.name ?? "sin datos");
    return {};
  }
  // La función devuelve rutas firmadas; les ponemos delante la URL pública.
  const fotos: Record<string, string> = {};
  for (const [id, ruta] of Object.entries(data[de] ?? {})) {
    if (typeof ruta === "string" && ruta.startsWith("/storage/v1/object/sign/fotos/")) {
      fotos[id] = `${urlServidor}${ruta}`;
    }
  }
  return fotos;
}

/** Devuelve true si con esta decisión hay conexión mutua. */
export async function decidir(sb: SupabaseClient, otro: string, tipo: "juntos" | "pasar"): Promise<boolean> {
  const { data, error } = await sb.rpc("decidir", { p_otro: otro, p_tipo: tipo });
  if (error) fallo(error.code, tr("No se ha podido guardar. Inténtalo de nuevo."));
  if (data === true) avisar(sb, { tipo: "conexion", otro });
  return data === true;
}

/** Vuelve a poner en Descubre a quien pasaste (borra tus «pasar»; la RLS solo deja borrar los tuyos). */
export async function repasarPasados(sb: SupabaseClient, yo: string) {
  const { error } = await sb.from("interacciones").delete().eq("de_id", yo).eq("tipo", "pasar");
  if (error) fallo(error.code, tr("No se ha podido. Inténtalo de nuevo."));
}

export async function misConexiones(sb: SupabaseClient): Promise<Conexion[]> {
  const { data, error } = await sb.rpc("mis_conexiones");
  if (error) fallo(error.code, tr("No se han podido cargar tus conexiones."));
  return (data ?? []) as Conexion[];
}

/**
 * Deshace mi "Caminar juntos": la conexión desaparece para los dos. Se marca
 * como "pasar" para que esa persona no vuelva a salir en Descubre; si ya no se
 * puede (p. ej. su viaje terminó), se borra la decisión.
 */
export async function deshacerConexion(sb: SupabaseClient, yo: string, otro: string) {
  const { error: errorPasar } = await sb.rpc("decidir", { p_otro: otro, p_tipo: "pasar" });
  if (!errorPasar) return;
  const { error } = await sb.from("interacciones").delete().eq("de_id", yo).eq("a_id", otro);
  if (error) fallo(error.code, tr("No se ha podido deshacer. Inténtalo de nuevo."));
}

export async function bloquear(sb: SupabaseClient, yo: string, otro: string) {
  const { error } = await sb.from("bloqueos").insert({ bloqueador_id: yo, bloqueado_id: otro });
  // Ya bloqueado: el resultado es el mismo.
  if (error && error.code !== "23505") fallo(error.code, tr("No se ha podido bloquear. Inténtalo de nuevo."));
}

export async function denunciar(
  sb: SupabaseClient,
  yo: string,
  otro: string,
  motivo: MotivoDenuncia,
  detalle: string,
) {
  const { error } = await sb.from("denuncias").insert({
    denunciante_id: yo,
    denunciado_id: otro,
    motivo,
    detalle: detalle.trim().slice(0, MAX_DETALLE_DENUNCIA),
  });
  if (error) fallo(error.code, tr("No se ha podido enviar la denuncia. Inténtalo de nuevo."));
}
