import {
  FILTRO_GRUPOS_TODOS,
  MAX_DETALLE_DENUNCIA,
  MAX_MENSAJE,
  rutaFotoPerfil,
  type FichaGrupo,
  type FiltroGrupos,
  type GrupoDescubrir,
  type InvitableGrupo,
  type InvitacionRecibida,
  type MensajeGrupo,
  type MiGrupo,
  type MotivoDenuncia,
  type NuevoGrupo,
  type SolicitudGrupo,
  tr, trServidor } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "expo-crypto";
import { avisar } from "./avisos-push";
import { bytesDesdeDataUrl } from "./perfil-remoto";

/**
 * Grupos con datos reales. Quién ve qué grupo, las plazas, los bloqueos y los
 * límites anti-abuso están en las funciones de la base de datos.
 */

export class ErrorGrupo extends Error {}

/** Se construye al usarlo, para que salga en el idioma actual. */
const errores = (): Record<string, string> => ({
  "42501": tr("Ese grupo ya no está disponible."),
  "23514": tr("Revisa los datos."),
  "23505": tr("Ya habías denunciado a esta persona. Lo estamos revisando."),
});

type ErrorSupabase = { code?: string; message?: string };

function fallo(error: ErrorSupabase, porDefecto: string): never {
  // Los límites (P0001) traen un mensaje pensado para la persona.
  if (error.code === "P0001" && error.message) throw new ErrorGrupo(trServidor(error.message));
  throw new ErrorGrupo((error.code && errores()[error.code]) || porDefecto);
}

export async function misGrupos(sb: SupabaseClient): Promise<MiGrupo[]> {
  const { data, error } = await sb.rpc("mis_grupos");
  if (error) fallo(error, tr("No se han podido cargar tus grupos."));
  return (data ?? []) as MiGrupo[];
}

/** Quien organiza pone (o quita, con texto vacío) el enlace al grupo de WhatsApp. */
export async function ponerEnlaceGrupo(sb: SupabaseClient, grupo: number, enlace: string) {
  const { error } = await sb.rpc("poner_enlace_grupo", { p_grupo: grupo, p_enlace: enlace });
  if (error?.code === "23514") throw new ErrorGrupo(tr("Ese enlace no es una invitación de WhatsApp (https://chat.whatsapp.com/…)."));
  if (error) fallo(error, tr("No se ha podido guardar el enlace."));
}

/** Grupos con plazas (sin los míos ni los descartados), los más afines primero. */
export async function descubrirGrupos(sb: SupabaseClient, filtro: FiltroGrupos = FILTRO_GRUPOS_TODOS): Promise<GrupoDescubrir[]> {
  const { data, error } = await sb.rpc("descubrir_grupos", {
    p_limite: 50,
    p_solo_mi_ruta: filtro.soloMiRuta,
    p_modo: filtro.modo,
    p_desde: filtro.desde || null,
    p_hasta: filtro.hasta || null,
  });
  if (error) fallo(error, tr("No se han podido cargar los grupos."));
  return (data ?? []) as GrupoDescubrir[];
}

/** «No» a un grupo: deja de salir en Descubre. */
export async function descartarGrupo(sb: SupabaseClient, grupo: number) {
  const { error } = await sb.rpc("descartar_grupo", { p_grupo: grupo });
  if (error) fallo(error, tr("No se ha podido guardar."));
}

/** Vuelven los grupos descartados (Pase del Camino). Devuelve cuántos. */
export async function recuperarGruposDescartados(sb: SupabaseClient): Promise<number> {
  const { data, error } = await sb.rpc("recuperar_grupos_descartados");
  if (error) fallo(error, tr("No se ha podido."));
  return Number(data ?? 0);
}

export async function crearGrupo(sb: SupabaseClient, g: NuevoGrupo): Promise<number> {
  const { data, error } = await sb.rpc("crear_grupo", {
    p_nombre: g.nombre.trim(),
    p_descripcion: g.descripcion.trim(),
    p_modo: g.modo,
    p_ritmo: g.ritmo,
    p_fecha: g.fecha || null,
    p_plazas: g.plazas,
    p_ruta: g.rutaId,
    p_etapa: g.etapa,
    p_privado: g.privado,
    p_fin: (g.fecha && g.fechaFin) || null,
  });
  if (error) fallo(error, tr("No se ha podido crear el grupo."));
  return Number(data);
}

export async function solicitarUnirse(sb: SupabaseClient, grupo: number, presentacion = "") {
  // `p_ficha`: esta app ya avisa, antes de enviar, de qué verá quien organiza.
  const { error } = await sb.rpc("solicitar_unirse", {
    p_grupo: grupo,
    p_presentacion: presentacion.trim().slice(0, 280),
    p_ficha: true,
  });
  if (error) fallo(error, tr("No se ha podido enviar la solicitud."));
  avisar(sb, { tipo: "solicitud", ref: grupo });
}

export async function solicitudesGrupo(sb: SupabaseClient, grupo: number): Promise<SolicitudGrupo[]> {
  const { data, error } = await sb.rpc("solicitudes_grupo", { p_grupo: grupo });
  if (error) fallo(error, tr("No se han podido cargar las solicitudes."));
  return (data ?? []) as SolicitudGrupo[];
}

export async function responderSolicitud(sb: SupabaseClient, grupo: number, usuario: string, aceptar: boolean) {
  const { error } = await sb.rpc("responder_solicitud", { p_grupo: grupo, p_usuario: usuario, p_aceptar: aceptar });
  if (error) fallo(error, tr("No se ha podido responder."));
  if (aceptar) avisar(sb, { tipo: "aceptado", ref: grupo, otro: usuario });
}

export async function salirGrupo(sb: SupabaseClient, grupo: number) {
  const { error } = await sb.rpc("salir_grupo", { p_grupo: grupo });
  if (error) fallo(error, tr("No se ha podido salir del grupo."));
}

export async function quitarMiembro(sb: SupabaseClient, grupo: number, usuario: string) {
  const { error } = await sb.rpc("quitar_miembro", { p_grupo: grupo, p_usuario: usuario });
  if (error) fallo(error, tr("No se ha podido sacar a esa persona del grupo."));
}

// ---------- Gestionar el grupo (quien organiza) ----------

export async function editarGrupo(sb: SupabaseClient, grupo: MiGrupo, f: FichaGrupo) {
  const { error } = await sb.rpc("editar_grupo", {
    p_grupo: grupo.id,
    p_nombre: f.nombre.trim(),
    p_descripcion: f.descripcion.trim(),
    p_plazas: f.plazas,
    // Solo si se ha cambiado: una ficha sin actualizar no puede volver público un grupo.
    p_privado: f.privado === grupo.privado ? null : f.privado,
    // Las fechas van juntas, también solo si han cambiado.
    ...(f.inicio && (f.inicio !== grupo.fecha_inicio || f.fin !== grupo.fecha_fin) ? { p_inicio: f.inicio, p_fin: f.fin } : {}),
  });
  if (error) fallo(error, tr("No se han podido guardar los cambios."));
}

const PREFIJO_FOTO = "grupo-";

/**
 * Borra de mi carpeta las fotos de grupo que ya no usa ninguno (grupo cerrado,
 * traspasado o foto cambiada). `margen`: no toca las recién subidas, por si se
 * están poniendo desde otro dispositivo.
 */
export async function limpiarFotosGrupo(sb: SupabaseClient, yo: string, grupos: MiGrupo[], margen = 60 * 60_000) {
  const enUso = new Set(grupos.map((g) => g.foto_path));
  const { data } = await sb.storage.from("fotos").list(yo, { limit: 100, search: PREFIJO_FOTO });
  const sobran = (data ?? [])
    .filter((f) => f.name.startsWith(PREFIJO_FOTO) && Date.now() - Date.parse(f.created_at ?? "") > margen)
    .map((f) => `${yo}/${f.name}`)
    .filter((ruta) => !enUso.has(ruta));
  if (sobran.length) await sb.storage.from("fotos").remove(sobran);
}

/** Pone una foto nueva (data URL ya reducida y sin EXIF) o la quita con null. */
export async function cambiarFotoGrupo(sb: SupabaseClient, yo: string, g: MiGrupo, dataUrl: string | null) {
  let ruta: string | null = null;
  if (dataUrl) {
    ruta = rutaFotoPerfil(yo, `${PREFIJO_FOTO}${randomUUID()}`);
    const { error } = await sb.storage
      .from("fotos")
      .upload(ruta, bytesDesdeDataUrl(dataUrl), { contentType: "image/jpeg", upsert: false });
    if (error) throw new ErrorGrupo(tr("No se ha podido subir la foto. Inténtalo de nuevo."));
  }
  const { error } = await sb.rpc("poner_foto_grupo", { p_grupo: g.id, p_foto: ruta });
  if (error) {
    if (ruta) await sb.storage.from("fotos").remove([ruta]);
    fallo(error, tr("No se ha podido guardar la foto."));
  }
  if (g.foto_path) await sb.storage.from("fotos").remove([g.foto_path]);
}

/** Mis conexiones que aún no están en el grupo. */
export async function conexionesParaGrupo(sb: SupabaseClient, grupo: number): Promise<InvitableGrupo[]> {
  const { data, error } = await sb.rpc("conexiones_para_grupo", { p_grupo: grupo });
  if (error) fallo(error, tr("No se han podido cargar tus conexiones."));
  return (data ?? []) as InvitableGrupo[];
}

export async function invitarAGrupo(sb: SupabaseClient, grupo: number, usuario: string) {
  const { error } = await sb.rpc("invitar_a_grupo", { p_grupo: grupo, p_usuario: usuario });
  if (error) fallo(error, tr("No se ha podido enviar la invitación."));
}

/** Grupos a los que me han invitado y aún no he respondido. */
export async function misInvitacionesGrupo(sb: SupabaseClient): Promise<InvitacionRecibida[]> {
  const { data, error } = await sb.rpc("mis_invitaciones_grupo");
  if (error) fallo(error, tr("No se han podido cargar tus grupos."));
  return (data ?? []) as InvitacionRecibida[];
}

export async function responderInvitacionGrupo(sb: SupabaseClient, grupo: number, aceptar: boolean) {
  const { error } = await sb.rpc("responder_invitacion_grupo", { p_grupo: grupo, p_aceptar: aceptar });
  if (error) fallo(error, tr("No se ha podido responder."));
}

/** Denuncia el nombre, la descripción o la foto del grupo. */
export async function denunciarGrupo(sb: SupabaseClient, grupo: number, motivo: MotivoDenuncia, detalle: string) {
  const { error } = await sb.rpc("denunciar_grupo", {
    p_grupo: grupo,
    p_motivo: motivo,
    p_detalle: detalle.trim().slice(0, MAX_DETALLE_DENUNCIA),
  });
  if (error) fallo(error, tr("No se ha podido enviar la denuncia."));
  avisar(sb, { tipo: "denuncia" });
}

// ---------- Chat de grupo ----------

export async function leerGrupo(sb: SupabaseClient, grupo: number): Promise<MensajeGrupo[]> {
  const { data, error } = await sb.rpc("conversacion_grupo", { p_grupo: grupo, p_limite: 50 });
  if (error) {
    if (error.code === "42501") throw new ErrorGrupo(tr("Ya no estás en este grupo."));
    fallo(error, tr("No se ha podido cargar el chat."));
  }
  return (data ?? []) as MensajeGrupo[];
}

export async function marcarLeidosGrupo(sb: SupabaseClient, grupo: number, hasta: number) {
  await sb.rpc("marcar_leidos_grupo", { p_grupo: grupo, p_hasta: hasta });
}

export async function enviarMensajeGrupo(sb: SupabaseClient, grupo: number, texto: string) {
  const { error } = await sb.rpc("enviar_mensaje_grupo", { p_grupo: grupo, p_texto: texto.slice(0, MAX_MENSAJE) });
  if (error) {
    if (error.code === "42501") throw new ErrorGrupo(tr("Ya no estás en este grupo."));
    if (error.code === "23514") throw new ErrorGrupo(tr("El mensaje tiene que tener entre 1 y 1000 caracteres."));
    fallo(error, tr("No se ha podido enviar. Comprueba tu conexión."));
  }
  avisar(sb, { tipo: "mensaje_grupo", ref: grupo });
}

export async function denunciarMensajeGrupo(sb: SupabaseClient, id: number, motivo: MotivoDenuncia, detalle: string) {
  const { error } = await sb.rpc("denunciar_mensaje_grupo", {
    p_mensaje: id,
    p_motivo: motivo,
    p_detalle: detalle.trim().slice(0, MAX_DETALLE_DENUNCIA),
  });
  if (error) fallo(error, tr("No se ha podido enviar la denuncia."));
  avisar(sb, { tipo: "denuncia" });
}

// ---------- Invitar con enlace ----------

/** Dirección del enlace (vive en el núcleo). */
export { enlaceInvitacion } from "@compostela/core";

/** Quien organiza: crea (o renueva) el enlace. El anterior deja de valer. */
export async function crearInvitacionGrupo(sb: SupabaseClient, grupo: number): Promise<string> {
  const { data, error } = await sb.rpc("crear_invitacion_grupo", { p_grupo: grupo });
  if (error || typeof data !== "string") fallo(error ?? {}, tr("No se ha podido crear el enlace."));
  return data as string;
}

export async function anularInvitacionGrupo(sb: SupabaseClient, grupo: number) {
  const { error } = await sb.rpc("anular_invitacion_grupo", { p_grupo: grupo });
  if (error) fallo(error, tr("No se ha podido anular el enlace."));
}

/** Hasta cuándo vale el enlace activo (ISO), o null si no hay. */
export async function invitacionActiva(sb: SupabaseClient, grupo: number): Promise<string | null> {
  const { data } = await sb.rpc("invitacion_grupo_activa", { p_grupo: grupo });
  return typeof data === "string" ? data : null;
}

export type GrupoInvitacion = {
  id: number;
  nombre: string;
  descripcion: string;
  ruta_id: string;
  fecha_inicio: string | null;
  dias: number;
  plazas: number;
  ocupadas: number;
  organiza: string;
  ya_dentro: boolean;
  etapa_inicio: number | null;
};

/** A qué grupo invita un código (null si ya no vale). */
export async function grupoPorInvitacion(sb: SupabaseClient, codigo: string): Promise<GrupoInvitacion | null> {
  const { data, error } = await sb.rpc("grupo_por_invitacion", { p_codigo: codigo });
  if (error) fallo(error, tr("No se ha podido abrir la invitación."));
  return ((data ?? []) as GrupoInvitacion[])[0] ?? null;
}

export async function unirseConInvitacion(sb: SupabaseClient, codigo: string): Promise<number> {
  const { data, error } = await sb.rpc("unirse_con_invitacion", { p_codigo: codigo });
  if (error?.code === "42501") throw new ErrorGrupo(tr("Esta invitación ya no vale. Pide un enlace nuevo a quien organiza."));
  if (error || typeof data !== "number") fallo(error ?? {}, tr("No se ha podido entrar en el grupo."));
  return data as number;
}

// ---------- Hablar a solas desde un grupo ----------

/** Estado del chat a solas con cada integrante: conectados, ya propuesto o nada. */
export type EstadoChatSolas = "conectados" | "propuesto" | null;

export async function estadoChatSolas(
  sb: SupabaseClient,
  yo: string,
  ids: string[],
  conectados: Set<string>,
): Promise<Record<string, EstadoChatSolas>> {
  const estado: Record<string, EstadoChatSolas> = {};
  const otros = ids.filter((id) => id !== yo);
  if (!otros.length) return estado;
  // Solo se leen las decisiones propias: las de la otra persona nunca llegan aquí.
  const { data } = await sb.from("interacciones").select("a_id, tipo, origen_grupo").eq("de_id", yo).in("a_id", otros);
  // Un «caminar juntos» de Descubre no es una solicitud: no le ha llegado nada.
  const propuestos = new Set(
    (data ?? []).filter((i) => i.tipo === "juntos" && i.origen_grupo != null).map((i) => i.a_id as string),
  );
  for (const id of otros) estado[id] = conectados.has(id) ? "conectados" : propuestos.has(id) ? "propuesto" : null;
  return estado;
}

/** Propone hablar a solas. Devuelve true si ya estáis conectados. */
export async function proponerChat(sb: SupabaseClient, grupo: number, otro: string): Promise<boolean> {
  const { data, error } = await sb.rpc("proponer_chat", { p_grupo: grupo, p_otro: otro });
  if (error) {
    if (error.code === "42501") throw new ErrorGrupo(tr("Ese perfil ya no está disponible."));
    fallo(error, tr("No se ha podido enviar la solicitud."));
  }
  return data === true;
}

export type SolicitudChat = { id: string; usuario: string; grupo_id: number | null; grupo: string | null; creado_en: string };

export async function solicitudesChat(sb: SupabaseClient): Promise<SolicitudChat[]> {
  const { data, error } = await sb.rpc("solicitudes_chat");
  if (error) fallo(error, tr("No se han podido cargar las solicitudes."));
  return (data ?? []) as SolicitudChat[];
}

/** Aceptar o ignorar. Devuelve true si quedáis conectados. */
export async function responderSolicitudChat(sb: SupabaseClient, otro: string, aceptar: boolean): Promise<boolean> {
  const { data, error } = await sb.rpc("responder_solicitud_chat", { p_otro: otro, p_aceptar: aceptar });
  if (error) {
    if (error.code === "P0002" || error.code === "42501") throw new ErrorGrupo(tr("Esa solicitud ya no existe."));
    fallo(error, tr("No se ha podido responder."));
  }
  return data === true;
}
