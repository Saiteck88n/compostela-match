import { IDIOMA_LABEL } from "./catalogos";
import { RITMO_LABEL } from "./data";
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
