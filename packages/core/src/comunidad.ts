import { IDIOMA_LABEL } from "./catalogos";
import { RITMO_LABEL, etapasDeRuta, formatFecha, rutaPorId } from "./data";
import { idiomaApp, tr } from "./i18n";
import { PLAZAS_MAX, PLAZAS_MIN, diasEntre, enumerar, fechasGrupoValidas } from "./validacion";
import type { Alojamiento, Busca, Idioma, Madrugar, Modo, Parada, Ritmo, Sociabilidad } from "./types";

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
  /** Perfil de ejemplo creado por el equipo: se etiqueta siempre como bot. */
  es_bot: boolean;
};

/** Quien te ha elegido, al abrir su globo (`abrir_globo()`). No trae compatibilidad. */
export type TarjetaGlobo = Omit<TarjetaDescubrir, "puntuacion"> & {
  /** La pasaste antes en Descubre, sin saber que te había elegido. */
  pasada: boolean;
};

/** Cada cuántas tarjetas aparecen los globos, si hay alguno. */
export const TARJETAS_ENTRE_GLOBOS = 8;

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
      t.semanas_coincidencia === 1
        ? tr("Coincidís 1 semana")
        : tr("Coincidís {n} semanas", { n: t.semanas_coincidencia }),
    );
  }
  if (t.idiomas_comunes.length > 0) {
    // En español, francés, italiano y portugués los idiomas van en minúscula.
    const minusculas = ["es", "fr", "it", "pt"].includes(idiomaApp());
    const nombres = t.idiomas_comunes.map((i) => (minusculas ? IDIOMA_LABEL[i].toLowerCase() : IDIOMA_LABEL[i]));
    razones.push(tr("Habláis {idiomas}", { idiomas: enumerar(nombres) }));
  } else {
    razones.push(tr("Sin idioma en común"));
  }
  if (t.ritmo === yo.ritmo) razones.push(tr("Mismo ritmo ({ritmo})", { ritmo: RITMO_LABEL[t.ritmo].toLowerCase() }));
  if (t.modo === yo.modo) razones.push(t.modo === "pie" ? tr("Los dos a pie") : tr("Los dos en bici"));
  return razones;
}

// ---------- En camino o planificando ----------

export type EstadoCamino = "en-camino" | "planificando";

/**
 * Cómo va el viaje de alguien, por semanas (la fecha exacta no se enseña).
 * Quien sale esta misma semana puede haber salido ya o no: se dice tal cual.
 */
export function salidaPorSemana(semanaInicio: string | null, hoy: string): "iniciado" | "esta-semana" | "futura" | "sin-fecha" {
  if (!semanaInicio) return "sin-fecha";
  const d = new Date(`${hoy}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const lunes = d.toISOString().slice(0, 10);
  return semanaInicio < lunes ? "iniciado" : semanaInicio === lunes ? "esta-semana" : "futura";
}

/** Lo que dura «cerca de mí» en el servidor (6 horas), en milisegundos. */
export const CERCA_DURA_MS = 6 * 60 * 60 * 1000;

// ---------- Filtros de Descubre ----------

/** Los mismos tramos que da `tramo_edad()` en el servidor. */
export const TRAMOS_EDAD = ["18-25", "26-35", "36-45", "46-55", "56-65", "66+"] as const;
export type TramoEdad = (typeof TRAMOS_EDAD)[number];

/** A quién quiero ver en Descubre → Personas. Lo vacío no filtra. */
export type FiltroPersonas = {
  genero: "mujer" | "hombre" | null;
  edades: TramoEdad[];
  modo: Modo | null;
  ritmos: Ritmo[];
  idiomas: Idioma[];
  /** Solo gente en tu misma zona de la ruta ahora (recíproco: las dos personas lo activan). */
  cerca: boolean;
  estado: EstadoCamino | null;
};
export const FILTRO_PERSONAS_TODAS: FiltroPersonas = { genero: null, edades: [], modo: null, ritmos: [], idiomas: [], cerca: false, estado: null };

/** Cuántos apartados filtran de verdad (para el número del botón). */
export function cuantosFiltros(f: FiltroPersonas): number {
  return [f.genero, f.modo, f.cerca, f.estado].filter(Boolean).length + [f.edades, f.ritmos, f.idiomas].filter((l) => l.length > 0).length;
}

/** Los filtros como los espera `descubrir_perfiles()`: solo los que se usan. */
export function filtroAParametros(f: FiltroPersonas): Record<string, string | string[] | boolean> {
  return {
    ...(f.genero && { p_genero: f.genero }),
    ...(f.edades.length > 0 && { p_edades: f.edades }),
    ...(f.modo && { p_modo: f.modo }),
    ...(f.ritmos.length > 0 && { p_ritmos: f.ritmos }),
    ...(f.idiomas.length > 0 && { p_idiomas: f.idiomas }),
    ...(f.cerca && { p_cerca: true }),
    ...(f.estado && { p_estado: f.estado }),
  };
}

/**
 * La barra de edad tiene dos bolas que se paran en los límites de los tramos:
 * `desde` es el primer tramo elegido y `hasta`, el siguiente al último (así
 * nunca se juntan). No se afina por años: probando edades una a una se sabría
 * la edad exacta de alguien, que solo ven sus conexiones.
 */
export type RangoEdad = { desde: number; hasta: number };

export function rangoDeTramos(edades: TramoEdad[]): RangoEdad {
  const i = edades.map((e) => TRAMOS_EDAD.indexOf(e));
  return i.length === 0 ? { desde: 0, hasta: TRAMOS_EDAD.length } : { desde: Math.min(...i), hasta: Math.max(...i) + 1 };
}

/** Los tramos entre las dos bolas; con la barra entera, ninguno (no filtra). */
export function tramosDeRango({ desde, hasta }: RangoEdad): TramoEdad[] {
  return desde === 0 && hasta === TRAMOS_EDAD.length ? [] : TRAMOS_EDAD.slice(desde, hasta);
}

/** Mueve una bola sin pasar de los extremos ni de la otra. */
export function moverRango(r: RangoEdad, bola: keyof RangoEdad, a: number): RangoEdad {
  return bola === "desde"
    ? { ...r, desde: Math.max(0, Math.min(a, r.hasta - 1)) }
    : { ...r, hasta: Math.min(TRAMOS_EDAD.length, Math.max(a, r.desde + 1)) };
}

/** Las edades que se ven en cada bola: «26» y «45», o «+66» al final. */
export function edadesDeRango({ desde, hasta }: RangoEdad): { min: string; max: string } {
  return {
    min: TRAMOS_EDAD[desde].match(/^\d+/)![0],
    max: hasta === TRAMOS_EDAD.length ? "+66" : TRAMOS_EDAD[hasta - 1].split("-")[1],
  };
}

// ---------- Rompehielos ----------

/**
 * Primeros mensajes sugeridos para una conexión, a partir de lo que tenéis en
 * común. Se ofrecen para rellenar el mensaje, nunca se envían solos.
 */
export function rompehielos(
  otro: Pick<Conexion, "ruta_id" | "modo" | "fecha_inicio"> & Partial<Pick<Conexion, "etapa_hoy" | "idiomas">>,
  yo: { fechaInicio?: string | null; modo: Modo },
): string[] {
  const ruta = rutaPorId(otro.ruta_id);
  const ideas: string[] = [];
  // Si ya está caminando y ha marcado su etapa, eso es lo más natural para empezar.
  const etapa = otro.etapa_hoy ? etapasDeRuta(otro.ruta_id).find((e) => e.orden === otro.etapa_hoy) : undefined;
  if (etapa) {
    ideas.push(tr("¡Hola! Veo que hoy vas de {desde} a {hasta}. ¿Qué tal la etapa?", { desde: etapa.from, hasta: etapa.to }));
  }
  if (otro.fecha_inicio && yo.fechaInicio) {
    ideas.push(
      otro.fecha_inicio === yo.fechaInicio
        ? tr("¡Hola! Salimos el mismo día, el {fecha}. ¿Desde dónde empiezas?", { fecha: formatFecha(otro.fecha_inicio) })
        : tr("¡Hola! Tú sales el {suya} y yo el {mia}. ¿Coincidimos en alguna etapa?", {
            suya: formatFecha(otro.fecha_inicio),
            mia: formatFecha(yo.fechaInicio),
          }),
    );
  } else {
    ideas.push(tr("¡Hola! ¿Desde dónde empiezas el {ruta}?", { ruta: ruta.nombre }));
  }
  ideas.push(
    otro.modo === "bici"
      ? tr("¿Cuántos kilómetros sueles hacer al día en bici?")
      : tr("¿Cuántos kilómetros te gusta hacer al día?"),
  );
  ideas.push(tr("¿Es tu primer Camino? ¿Qué te ha animado a hacerlo?"));
  if (otro.modo === yo.modo) {
    ideas.push(tr("¿Dormimos en albergues o prefieres reservar alojamiento?"));
  }
  // Si no habla español pero sí inglés, una idea en inglés tal cual (es para enviársela).
  if (otro.idiomas && !otro.idiomas.includes("es") && otro.idiomas.includes("en")) {
    ideas.push("Hi! Where are you starting your Camino? 🙂");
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
  { k: "menor", get l() { return tr("Puede ser menor de edad"); }, get d() { return tr("Se oculta al momento hasta que lo revisemos."); } },
  { k: "acoso", get l() { return tr("Acoso o insistencia"); }, get d() { return tr("Mensajes que no quieres recibir, amenazas o insultos."); } },
  { k: "contenido_sexual", get l() { return tr("Contenido sexual o violento"); }, get d() { return tr("Desnudos, imágenes violentas o mensajes sexuales. Las fotos pueden ocultarse hasta que lo revisemos."); } },
  { k: "suplantacion", get l() { return tr("Perfil falso"); }, get d() { return tr("Se hace pasar por otra persona o la foto no es suya."); } },
  { k: "spam", get l() { return tr("Publicidad o estafa"); }, get d() { return tr("Vende algo, pide dinero o te lleva a otra web."); } },
  { k: "peligro", get l() { return tr("Me ha hecho sentir en peligro"); }, get d() { return tr("Si es una emergencia, llama al 112."); } },
  { k: "otro", get l() { return tr("Otro motivo"); }, get d() { return tr("Cuéntanoslo en el detalle."); } },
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
  /** Etapa desde la que sale (null: el grupo no lo dice). */
  etapa_inicio: number | null;
};

/** Filtros de Descubre → Grupos. */
/** `desde` y `hasta` (ISO o vacío): cuándo sale el grupo; se compara por semanas. */
export type FiltroGrupos = { soloMiRuta: boolean; modo: Modo | null; desde: string; hasta: string };
export const FILTRO_GRUPOS_TODOS: FiltroGrupos = { soloMiRuta: false, modo: null, desde: "", hasta: "" };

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
  /** Enlace de invitación al grupo de WhatsApp (solo lo ven los miembros). */
  enlace_whatsapp: string | null;
  /** Si hay foto (solo miembros). La imagen se pide aparte. */
  con_foto: boolean;
  /** Fichero de la foto; solo lo recibe quien organiza. */
  foto_path: string | null;
  /** Etapa desde la que sale (null: el grupo no lo dice). */
  etapa_inicio: number | null;
  /** No sale en Descubre: solo se entra con invitación o enlace. */
  privado: boolean;
  /** Último día previsto (solo miembros). */
  fecha_fin: string | null;
  /** Último día en que se puede escribir (solo miembros). */
  caduca: string | null;
  /** Falso si el viaje terminó y nadie escribe desde hace un mes, o si ha caducado. */
  activo: boolean;
};

/** Días antes de caducar en que se avisa en el grupo. */
export const AVISO_CADUCIDAD_DIAS = 5;

/** Aviso para quienes están en el grupo sobre su fecha de caducidad (null: nada que decir). */
export function avisoCaducidad(
  g: Pick<MiGrupo, "estado" | "vigente" | "activo" | "fecha_fin" | "caduca" | "soy_creador">,
  hoy: string,
): string | null {
  if (g.estado !== "miembro" || !g.caduca || !g.fecha_fin) return null;
  if (!g.vigente) return tr("Este grupo ha caducado. Podéis leer el chat tres meses más; después se borra.");
  const fecha = formatFecha(g.caduca);
  if (diasEntre(hoy, g.caduca) <= AVISO_CADUCIDAD_DIAS) {
    return g.soy_creador
      ? tr("Este grupo caduca el {fecha}. Si el viaje sigue, cambia la fecha de fin en «Integrantes».", { fecha })
      : tr("Este grupo caduca el {fecha}. Si el viaje sigue, pide a quien organiza que cambie la fecha de fin.", { fecha });
  }
  if (g.fecha_fin < hoy) return tr("El viaje ya ha terminado. Podéis escribir hasta el {fecha}.", { fecha });
  return null;
}

/** Lo que quien organiza puede cambiar del grupo. */
export type FichaGrupo = {
  nombre: string;
  descripcion: string;
  plazas: number;
  privado: boolean;
  /** Inicio y fin previstos (ISO), o los dos vacíos. */
  inicio: string;
  fin: string;
};

/** Mismas reglas que `editar_grupo()`: no caben menos plazas que integrantes. */
export function fichaGrupoValida(f: FichaGrupo, integrantes: number): boolean {
  return (
    f.nombre.trim().length > 0 &&
    f.nombre.trim().length <= 40 &&
    f.descripcion.trim().length <= 240 &&
    Number.isInteger(f.plazas) &&
    f.plazas >= Math.max(PLAZAS_MIN, integrantes) &&
    f.plazas <= PLAZAS_MAX &&
    fechasGrupoValidas(f.inicio, f.fin)
  );
}

/** Una conexión a la que se puede invitar (`conexiones_para_grupo()`). */
export type InvitableGrupo = { id: string; usuario: string; invitada: boolean };

/** Un grupo al que me han invitado y aún no he respondido. */
export type InvitacionRecibida = {
  id: number;
  nombre: string;
  descripcion: string;
  ruta_id: string;
  modo: Modo;
  ritmo: Ritmo;
  /** Lunes de la semana de salida: el día exacto solo lo ven los miembros. */
  semana_inicio: string | null;
  plazas: number;
  ocupadas: number;
  organiza: string;
  /** Etapa desde la que sale (null: el grupo no lo dice). */
  etapa_inicio: number | null;
};

/** Enlace de invitación de WhatsApp válido (la misma regla que la base de datos). */
export const ENLACE_WHATSAPP = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{10,40}$/;

/** Recuento honesto de tu ruta: cuántas personas hay y cuántas coinciden contigo. */
export type RecuentoRuta = { en_ruta: number; coinciden: number };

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
  /** Unas líneas de quien pide plaza (puede ir vacía). */
  presentacion: string;
  // Lo que sigue llega null si pidió plaza sin ver el aviso de qué se enseña.
  ruta_id: string | null;
  etapa: number | null;
  /** Lunes de la semana en que sale. */
  semana_inicio: string | null;
  paradas: Parada[] | null;
  alojamiento: Alojamiento | null;
  sociabilidad: Sociabilidad | null;
  madrugar: Madrugar | null;
  verificado: boolean | null;
  /** Primer día del mes en que se registró. */
  en_yagora_desde: string | null;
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
  return ocupadas >= plazas ? tr("Completo") : tr("{ocupadas}/{plazas} plazas", { ocupadas, plazas });
}

// ---------- Tu familia del Camino ----------

/** Alguien con quien hiciste el Camino: una conexión o alguien de tus grupos. */
export type Familiar = { id: string; usuario: string; conexion: boolean; grupos: string[] };

/**
 * «Tu familia del Camino» al llegar: tus conexiones y la gente de tus grupos
 * (solo los grupos vigentes donde eres miembro), sin repetir a nadie ni contarte a ti.
 * Primero las conexiones; luego por nombre. Solo lo ves tú.
 */
export function familiaDelCamino(
  yo: string,
  conexiones: (Pick<Conexion, "id" | "usuario"> & { es_bot?: boolean })[],
  grupos: Pick<MiGrupo, "nombre" | "estado" | "vigente" | "miembros">[],
): Familiar[] {
  const porId = new Map<string, Familiar>();
  for (const c of conexiones) {
    if (c.id !== yo && !c.es_bot) porId.set(c.id, { id: c.id, usuario: c.usuario, conexion: true, grupos: [] });
  }
  for (const g of grupos) {
    // Como las conexiones, la gente de un grupo caducado ya no se enseña.
    if (g.estado !== "miembro" || !g.vigente) continue;
    for (const m of g.miembros) {
      if (m.id === yo) continue;
      const f = porId.get(m.id) ?? { id: m.id, usuario: m.usuario, conexion: false, grupos: [] };
      if (!f.grupos.includes(g.nombre)) f.grupos.push(g.nombre);
      porId.set(m.id, f);
    }
  }
  return [...porId.values()].sort(
    (a, b) => Number(b.conexion) - Number(a.conexion) || a.usuario.localeCompare(b.usuario),
  );
}
