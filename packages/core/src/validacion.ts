import { EDAD_MAXIMA, EDAD_MINIMA, MAX_DESCRIPCION } from "./catalogos";
import { tr } from "./i18n";
import type { Modo, PerfilUsuario, Ritmo } from "./types";

/**
 * Reglas de validación compartidas por web y móvil. Cuando haya backend, el
 * servidor aplicará las mismas reglas (además de las de la base de datos): el
 * cliente nunca es la única barrera.
 */

export const MIN_USUARIO = 3;
/**
 * Caracteres admitidos en el nombre de usuario: letras (con tildes, ñ, ç),
 * números, _ . - y espacios sueltos entre palabras ("José Luis"). Es la misma
 * regla que aplica la base de datos (CHECK en perfiles.usuario), con los
 * mismos rangos de caracteres, para que lo que el cliente acepta lo acepte
 * siempre el servidor.
 */
const CARACTER_USUARIO = "A-Za-z0-9_.\\-\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u00FF";
export const USUARIO_VALIDO = new RegExp(`^[${CARACTER_USUARIO}]+( [${CARACTER_USUARIO}]+)*$`);

/** Deja el nombre como lo guarda la base de datos: sin espacios dobles ni en los extremos. */
export function limpiarUsuario(v: string): string {
  return v.normalize("NFC").replace(/\s+/g, " ").trim();
}

/** Qué le pasa al nombre de usuario, o null si vale. */
export function problemaUsuario(v: string): string | null {
  const u = limpiarUsuario(v);
  if (u.length < MIN_USUARIO) return tr("un nombre de usuario");
  if (u.length > MAX_USUARIO) return tr("un nombre de usuario de {max} caracteres como mucho", { max: MAX_USUARIO });
  if (!USUARIO_VALIDO.test(u)) return tr("un nombre de usuario con letras, números, espacios, _ . o -");
  return null;
}
export const MAX_USUARIO = 24;
export const MAX_ORIGEN = 40;
export const DIAS_MIN = 1;
export const DIAS_MAX = 45;
/** La barra de días va de 1 a 20; el último tramo es «más de 20» (21 a 45). */
export const DIAS_BARRA = 20;
/** Marcas de la barra de días, que también se pueden pulsar. */
export const MARCAS_DIAS = [1, 5, 10, 15, 20] as const;

/**
 * Días al elegir «más de 20» en la barra: lo que tardarías en la ruta entera a
 * tu ritmo, entre 21 y 45. Así el viaje sigue durando lo que de verdad dura
 * (para coincidir con otros peregrinos), y luego se puede ajustar.
 */
export function diasMasDe20(sugerido: number): number {
  return Math.min(DIAS_MAX, Math.max(DIAS_BARRA + 1, Math.round(sugerido)));
}

/** Pasos del asistente de bienvenida (los títulos se traducen al leerlos). */
export const PASOS = [
  { get titulo() { return tr("Quién eres"); } },
  { get titulo() { return tr("Cómo caminas"); } },
  { get titulo() { return tr("Cómo eres"); } },
  { get titulo() { return tr("Qué buscas"); } },
] as const;

/** Qué le falta al perfil para poder pasar del paso `paso` del asistente. */
export function faltasPaso(paso: number, p: PerfilUsuario): string[] {
  const faltas: string[] = [];
  if (paso === 0) {
    if (!p.foto) faltas.push(tr("una foto"));
    const problema = problemaUsuario(p.usuario);
    if (problema) faltas.push(problema);
    if (!p.fechaNacimiento) faltas.push(tr("tu fecha de nacimiento"));
    else if (!edadValida(edadDesde(p.fechaNacimiento))) {
      faltas.push(tr("una fecha de nacimiento válida (mayores de {edad})", { edad: EDAD_MINIMA }));
    }
    if (p.idiomas.length === 0) faltas.push(tr("al menos un idioma"));
  }
  // La fecha de salida, la descripción y las paradas son opcionales.
  return faltas;
}

/** "a", "a y b", "a, b y c": la lista de faltas en el idioma de la app. */
export function enumerar(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return tr("{lista} y {ultimo}", { lista: items.slice(0, -1).join(", "), ultimo: items[items.length - 1] });
}

/** Un perfil está completo cuando ningún paso tiene faltas. */
export function perfilCompleto(p: PerfilUsuario): boolean {
  return PASOS.every((_, i) => faltasPaso(i, p).length === 0);
}

/**
 * Años cumplidos en la fecha `hoy` para alguien nacido en `iso` ("1990-05-12").
 * NaN si la fecha no es válida.
 */
export function edadDesde(iso: string, hoy: Date = new Date()): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return Number.NaN;
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const nacimiento = new Date(a, me - 1, d);
  if (nacimiento.getFullYear() !== a || nacimiento.getMonth() !== me - 1 || nacimiento.getDate() !== d) {
    return Number.NaN;
  }
  let edad = hoy.getFullYear() - a;
  if (hoy.getMonth() < me - 1 || (hoy.getMonth() === me - 1 && hoy.getDate() < d)) edad--;
  return edad;
}

/** Fecha ISO más reciente que permite tener la edad mínima hoy. */
export function nacimientoMaximo(hoy: Date = new Date()): string {
  return hoyISO(new Date(hoy.getFullYear() - EDAD_MINIMA, hoy.getMonth(), hoy.getDate()));
}

export function edadValida(edad: number): boolean {
  return Number.isInteger(edad) && edad >= EDAD_MINIMA && edad <= EDAD_MAXIMA;
}

/** Limpia el perfil antes de guardarlo: recorta espacios y longitudes. */
export function normalizarPerfil(p: PerfilUsuario): PerfilUsuario {
  const edad = edadDesde(p.fechaNacimiento);
  return {
    ...p,
    edad: Number.isNaN(edad) ? p.edad : edad,
    usuario: limpiarUsuario(p.usuario).slice(0, MAX_USUARIO).trim(),
    descripcion: p.descripcion.trim().slice(0, MAX_DESCRIPCION),
    origen: p.origen.trim().slice(0, MAX_ORIGEN),
    dias: Math.min(DIAS_MAX, Math.max(DIAS_MIN, Math.round(p.dias))),
  };
}

// ---------- Grupos ----------

export const PLAZAS_MIN = 2;
export const PLAZAS_MAX = 10;

export type NuevoGrupo = {
  nombre: string;
  descripcion: string;
  modo: Modo;
  ritmo: Ritmo;
  plazas: number;
  fecha: string;
  /** Fin previsto (vacío: el servidor usa los días de tu perfil). */
  fechaFin: string;
  rutaId: string;
  /** Etapa de la ruta desde la que sale el grupo. */
  etapa: number;
  /** Privado: no sale en Descubre; solo se entra con invitación o enlace. */
  privado: boolean;
};

export const NUEVO_GRUPO_VACIO: NuevoGrupo = {
  nombre: "",
  descripcion: "",
  modo: "pie",
  ritmo: "moderado",
  plazas: 4,
  fecha: "",
  fechaFin: "",
  rutaId: "frances",
  etapa: 1,
  privado: false,
};

/** Grupo nuevo con la ruta, la salida, el modo y el ritmo de quien lo crea (los puede cambiar). */
export function grupoEnBlanco(p: Pick<PerfilUsuario, "rutaId" | "etapa" | "modo" | "ritmo">): NuevoGrupo {
  return { ...NUEVO_GRUPO_VACIO, rutaId: p.rutaId, etapa: p.etapa, modo: p.modo, ritmo: p.ritmo };
}

export function grupoValido(g: NuevoGrupo): boolean {
  return (
    g.nombre.trim().length > 0 &&
    Number.isInteger(g.plazas) &&
    g.plazas >= PLAZAS_MIN &&
    g.plazas <= PLAZAS_MAX &&
    (!g.fechaFin || fechasGrupoValidas(g.fecha, g.fechaFin))
  );
}

// ---------- Fechas ----------

/** Lo máximo que puede durar el viaje de un grupo (igual que en la base de datos). */
export const DIAS_GRUPO_MAX = 90;

/** Suma días a una fecha ISO ("2026-09-12"). */
export function sumarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Días de una fecha ISO a otra (negativo si `hasta` va antes). */
export const diasEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 864e5);

export function fechasGrupoValidas(inicio: string, fin: string): boolean {
  if (!inicio || !fin) return !inicio && !fin;
  const n = diasEntre(inicio, fin);
  return n >= 0 && n < DIAS_GRUPO_MAX;
}

/** Al cambiar el inicio, el fin se mueve igual: el viaje dura lo mismo (o `dias` si aún no hay fin). */
export function finAlMoverInicio(inicio: string, antes: { inicio: string; fin: string }, dias: number): string {
  if (!inicio) return "";
  return sumarDias(inicio, antes.inicio && antes.fin ? Math.max(0, diasEntre(antes.inicio, antes.fin)) : dias - 1);
}

/** ¿Está el viaje en curso el día `hoy` (ISO)? Sin fecha de salida, no. */
export function viajeEnCurso(fechaInicio: string, dias: number, hoy: string): boolean {
  if (!fechaInicio) return false;
  const inicio = new Date(`${fechaInicio}T00:00:00Z`).getTime();
  const dia = new Date(`${hoy}T00:00:00Z`).getTime();
  if (Number.isNaN(inicio) || Number.isNaN(dia)) return false;
  const transcurridos = (dia - inicio) / 864e5;
  return transcurridos >= 0 && transcurridos <= dias;
}

/** ¿Se ofrece «Empiezo hoy»? Sin fecha de salida o antes de ella. */
export const puedeEmpezarHoy = (fechaInicio: string, hoy: string) => !fechaInicio || fechaInicio > hoy;

/** Fecha local de hoy en ISO ("2026-09-12"), el formato que guardamos. */
export function hoyISO(ahora: Date = new Date()): string {
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, "0");
  const d = String(ahora.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
