import {
  MAX_DETALLE_DENUNCIA,
  filtroAParametros,
  type Conexion,
  type FiltroPersonas,
  type MotivoDenuncia,
  type TarjetaDescubrir,
  type TarjetaGlobo,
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
/** Has llegado al máximo del día: la tarjeta sigue ahí para mañana. */
export class ErrorLimite extends ErrorDescubrir {}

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

export const fotosDe = async (sb: SupabaseClient, ids: string[]) => (await pedirFotos(sb, { ids }, ids.length)).fotos;

/** Lo mismo para las fotos de los grupos de los que soy miembro, por id de grupo. */
export const fotosDeGrupos = async (sb: SupabaseClient, ids: number[]): Promise<Record<number, string>> =>
  (await pedirFotos(sb, { grupos: ids }, ids.length)).grupos;

/** La foto principal y las de más, en una sola llamada (una función antigua solo da la principal). */
export async function fotosYMas(sb: SupabaseClient, ids: string[]): Promise<{ fotos: Record<string, string>; mas: Record<string, string[]> }> {
  const r = await pedirFotos(sb, { ids, galerias: ids }, ids.length);
  return { fotos: r.fotos, mas: Object.fromEntries(Object.entries(r.galerias).map(([id, g]) => [id, enOrden(g, 1)])) };
}

/** Todas las de una persona, con la principal delante (moderación). `null` si no se han podido pedir. */
export async function galeriaDe(sb: SupabaseClient, id: string): Promise<string[] | null> {
  const { galerias, fallo } = await pedirFotos(sb, { galerias: [id] }, 1);
  return fallo ? null : enOrden(galerias[id] ?? {}, 0);
}

const enOrden = (g: Record<string, string>, desde: number) =>
  Object.keys(g).map(Number).filter((n) => n >= desde).sort((a, b) => a - b).map((n) => g[n]);

type Rutas = Record<string, string>;

async function pedirFotos(
  sb: SupabaseClient,
  body: { ids?: string[]; grupos?: number[]; galerias?: string[] },
  cuantas: number,
): Promise<{ fotos: Rutas; grupos: Rutas; galerias: Record<string, Rutas>; fallo?: boolean }> {
  const nada = { fotos: {}, grupos: {}, galerias: {} };
  if (cuantas === 0) return nada;
  const { data, error } = await sb.functions.invoke<{ fotos?: Rutas; grupos?: Rutas; galerias?: Record<string, Rutas> }>("fotos", { body });
  // Sin fotos la app sigue funcionando (se muestra la inicial). Avisamos en
  // consola (sin datos personales) para poder diagnosticarlo.
  if (error || !data) {
    console.warn("fotos: no disponibles", error?.name ?? "sin datos");
    return { ...nada, fallo: true };
  }
  return {
    fotos: conDireccion(data.fotos),
    grupos: conDireccion(data.grupos),
    galerias: Object.fromEntries(Object.entries(data.galerias ?? {}).map(([id, g]) => [id, conDireccion(g)])),
  };
}

/** La función devuelve rutas firmadas; les ponemos delante la URL pública. */
function conDireccion(rutas: Rutas = {}): Rutas {
  return Object.fromEntries(
    Object.entries(rutas)
      .filter(([, r]) => typeof r === "string" && r.startsWith("/storage/v1/object/sign/fotos/"))
      .map(([id, r]) => [id, `${urlServidor}${r}`]),
  );
}

/** Devuelve true si con esta decisión hay conexión mutua. */
export async function decidir(sb: SupabaseClient, otro: string, tipo: "juntos" | "pasar"): Promise<boolean> {
  // Descubre avisa de que la otra persona puede ver que la has elegido.
  return guardarDecision(sb, "decidir", otro, tipo, { p_avisado: true });
}

/** Igual, desde un globo: si es que no, ese globo no vuelve a salir. */
export async function responderGlobo(sb: SupabaseClient, otro: string, tipo: "juntos" | "pasar"): Promise<boolean> {
  return guardarDecision(sb, "responder_globo", otro, tipo);
}

async function guardarDecision(sb: SupabaseClient, funcion: string, otro: string, tipo: "juntos" | "pasar", mas = {}): Promise<boolean> {
  const { data, error } = await sb.rpc(funcion, { p_otro: otro, p_tipo: tipo, ...mas });
  if (error?.code === "P0001") throw new ErrorLimite(tr(error.message));
  if (error) fallo(error.code, tr("No se ha podido guardar. Inténtalo de nuevo."));
  if (tipo === "juntos") avisar(sb, { tipo: data === true ? "conexion" : "globo", otro });
  return data === true;
}

/** Cuántas personas te han elegido y esperan respuesta (sin decir quién). Si falla, ninguna. */
export async function globosPendientes(sb: SupabaseClient): Promise<number> {
  const { data, error } = await sb.rpc("globos_pendientes");
  return error || typeof data !== "number" ? 0 : data;
}

/** Quién hay en el globo. `null` si ya no queda ninguno. */
export async function abrirGlobo(sb: SupabaseClient): Promise<TarjetaGlobo | null> {
  const { data, error } = await sb.rpc("abrir_globo");
  if (error?.code === "P0001") throw new ErrorDescubrir(tr(error.message));
  if (error) fallo(error.code, tr("No se ha podido abrir. Inténtalo de nuevo."));
  return (data as TarjetaGlobo[] | null)?.[0] ?? null;
}

/**
 * Vuelve a poner en Descubre a quien pasaste (borra tus «pasar»; la RLS solo deja
 * borrar los tuyos). Los «no» definitivos, a un globo o a una conexión, se quedan.
 */
export async function repasarPasados(sb: SupabaseClient, yo: string) {
  const { error } = await sb.from("interacciones").delete().eq("de_id", yo).eq("tipo", "pasar").eq("sin_globo", false);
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

export async function denunciar(sb: SupabaseClient, otro: string, motivo: MotivoDenuncia, detalle: string) {
  const { error } = await sb.rpc("denunciar_perfil", {
    p_usuario: otro,
    p_motivo: motivo,
    p_detalle: detalle.trim().slice(0, MAX_DETALLE_DENUNCIA),
  });
  if (error) fallo(error.code, tr("No se ha podido enviar la denuncia. Inténtalo de nuevo."));
  avisar(sb, { tipo: "denuncia" });
}
