import { IDIOMA_LABEL } from "./catalogos";
import { RITMO_LABEL, formatFecha, rutaPorId } from "./data";
import type { Busca, Idioma, Modo, Parada, Ritmo } from "./types";

/**
 * Tipos y textos de Descubrir con datos reales, de las conexiones y de las
 * denuncias. La compatibilidad la calcula el servidor; aquí solo la contamos.
 */

/** Una tarjeta de Descubrir tal y como la devuelve `descubrir_perfiles()`. */
export type TarjetaDescubrir = {
  id: string;
  usuario: string;
  edad_tramo: string;
  descripcion: string;
  idiomas: Idioma[];
  modo: Modo;
  ritmo: Ritmo;
  ruta_id: string;
  semana_inicio: string | null;
  paradas: Parada[];
  busca: Busca;
  /** Semanas que coincidís (por semanas, para no revelar días exactos). */
  semanas_coincidencia: number;
  idiomas_comunes: Idioma[];
  puntuacion: number;
  /** Los dos habéis marcado hoy vuestra etapa y estáis a una o menos. */
  cerca_hoy: boolean;
  /** Perfil de ejemplo creado por el equipo: se etiqueta siempre como bot. */
  es_bot: boolean;
};

/** Una conexión mutua, con el detalle que solo ven las conexiones. */
export type Conexion = {
  id: string;
  usuario: string;
  edad: number;
  descripcion: string;
  idiomas: Idioma[];
  modo: Modo;
  ritmo: Ritmo;
  ruta_id: string;
  fecha_inicio: string | null;
  dias: number;
  conectados_desde: string;
  /** Etapa en la que está hoy, si la ha marcado hoy. */
  etapa_hoy: number | null;
  es_bot: boolean;
};

/** Razones legibles de la compatibilidad, de más a menos importante. */
export function razonesCompatibilidad(
  t: Pick<TarjetaDescubrir, "semanas_coincidencia" | "idiomas_comunes" | "ritmo" | "modo">,
  yo: { ritmo: Ritmo; modo: Modo },
): string[] {
  const razones: string[] = [];
  if (t.semanas_coincidencia > 0) {
    razones.push(
      t.semanas_coincidencia === 1 ? "Coincidís 1 semana" : `Coincidís ${t.semanas_coincidencia} semanas`,
    );
  }
  if (t.idiomas_comunes.length > 0) {
    razones.push(`Habláis ${t.idiomas_comunes.map((i) => IDIOMA_LABEL[i].toLowerCase()).join(" y ")}`);
  } else {
    razones.push("Sin idioma en común");
  }
  if (t.ritmo === yo.ritmo) razones.push(`Mismo ritmo (${RITMO_LABEL[t.ritmo].toLowerCase()})`);
  if (t.modo === yo.modo) razones.push(t.modo === "pie" ? "Los dos a pie" : "Los dos en bici");
  return razones;
}

// ---------- Rompehielos ----------

/**
 * Primeros mensajes sugeridos para una conexión, a partir de lo que tenéis en
 * común. Se ofrecen para rellenar el mensaje, nunca se envían solos.
 */
export function rompehielos(
  otro: Pick<Conexion, "ruta_id" | "modo" | "fecha_inicio">,
  yo: { fechaInicio?: string | null; modo: Modo },
): string[] {
  const ruta = rutaPorId(otro.ruta_id);
  const ideas: string[] = [];
  if (otro.fecha_inicio && yo.fechaInicio) {
    ideas.push(
      otro.fecha_inicio === yo.fechaInicio
        ? `¡Hola! Salimos el mismo día, el ${formatFecha(otro.fecha_inicio)}. ¿Desde dónde empiezas?`
        : `¡Hola! Tú sales el ${formatFecha(otro.fecha_inicio)} y yo el ${formatFecha(yo.fechaInicio)}. ¿Coincidimos en alguna etapa?`,
    );
  } else {
    ideas.push(`¡Hola! ¿Desde dónde empiezas el ${ruta.nombre}?`);
  }
  ideas.push(
    otro.modo === "bici"
      ? "¿Cuántos kilómetros sueles hacer al día en bici?"
      : "¿Cuántos kilómetros te gusta hacer al día?",
  );
  ideas.push("¿Es tu primer Camino? ¿Qué te ha animado a hacerlo?");
  if (otro.modo === yo.modo) {
    ideas.push("¿Dormimos en albergues o prefieres reservar alojamiento?");
  }
  return ideas;
}

// ---------- Denuncias ----------

export type MotivoDenuncia =
  | "menor"
  | "acoso"
  | "contenido_sexual"
  | "suplantacion"
  | "spam"
  | "peligro"
  | "otro";

export const MOTIVOS_DENUNCIA: { k: MotivoDenuncia; l: string; d: string }[] = [
  { k: "menor", l: "Puede ser menor de edad", d: "Se oculta al momento hasta que lo revisemos." },
  { k: "acoso", l: "Acoso o insistencia", d: "Mensajes que no quieres recibir, amenazas o insultos." },
  { k: "contenido_sexual", l: "Contenido sexual", d: "Fotos o mensajes sexuales." },
  { k: "suplantacion", l: "Perfil falso", d: "Se hace pasar por otra persona o la foto no es suya." },
  { k: "spam", l: "Publicidad o estafa", d: "Vende algo, pide dinero o te lleva a otra web." },
  { k: "peligro", l: "Me ha hecho sentir en peligro", d: "Si es una emergencia, llama al 112." },
  { k: "otro", l: "Otro motivo", d: "Cuéntanoslo en el detalle." },
];

export const MAX_DETALLE_DENUNCIA = 500;

/** Longitud máxima de un mensaje del chat (la misma que en la base de datos). */
export const MAX_MENSAJE = 1000;

// ---------- Grupos con datos reales ----------

/** Un grupo de mi ruta con plazas libres, tal y como lo da `descubrir_grupos()`. */
export type GrupoDescubrir = {
  id: number;
  nombre: string;
  descripcion: string;
  modo: Modo;
  ritmo: Ritmo;
  ruta_id: string;
  /** Lunes de la semana de salida (nunca el día exacto a quien no es miembro). */
  semana_inicio: string | null;
  plazas: number;
  ocupadas: number;
  semanas_coincidencia: number;
  puntuacion: number;
};

export type MiembroGrupo = { id: string; usuario: string; organiza: boolean };

/** Un grupo en el que estoy o he pedido plaza (`mis_grupos()`). */
export type MiGrupo = {
  id: number;
  nombre: string;
  descripcion: string;
  modo: Modo;
  ritmo: Ritmo;
  ruta_id: string;
  /** Exacta si soy miembro; el lunes de esa semana si está pendiente. */
  fecha_inicio: string | null;
  plazas: number;
  ocupadas: number;
  estado: "pendiente" | "miembro";
  soy_creador: boolean;
  vigente: boolean;
  /** Solicitudes por responder (solo si organizo). */
  solicitudes: number;
  sin_leer: number;
  /** Solo se rellena si soy miembro. */
  miembros: MiembroGrupo[];
};

/** Una petición de plaza, para quien organiza. */
export type SolicitudGrupo = {
  usuario_id: string;
  usuario: string;
  edad_tramo: string;
  descripcion: string;
  idiomas: Idioma[];
  modo: Modo;
  ritmo: Ritmo;
  semanas_coincidencia: number;
  creado_en: string;
};

export type MensajeGrupo = {
  id: number;
  mio: boolean;
  autor_id: string;
  autor: string;
  texto: string;
  creado_en: string;
};

/** "3/5 plazas" o "Completo". */
export function textoPlazas(ocupadas: number, plazas: number): string {
  return ocupadas >= plazas ? "Completo" : `${ocupadas}/${plazas} plazas`;
}
