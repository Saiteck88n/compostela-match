import { RITMO_KMDIA } from "@compostela/core";
import { IDIOMAS, localeDe, type Idioma } from "@/i18n";

/**
 * Páginas «compañía para el {ruta} en {mes}»: lo que la gente busca en Google
 * antes de salir. Solo cálculos con datos del núcleo (km de la ruta y ritmos):
 * nada de usuarios ni recuentos inventados.
 */

/** Meses publicados: la temporada del Año Santo 2027. */
export const MESES = ["2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09", "2027-10"] as const;
export type Mes = (typeof MESES)[number];

export const esMes = (v: string): v is Mes => (MESES as readonly string[]).includes(v);

const fecha = (iso: string) => new Date(`${iso}T12:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** «junio de 2027» en el idioma de la página. */
export function nombreMes(idioma: Idioma, mes: Mes): string {
  return fecha(`${mes}-01`).toLocaleDateString(localeDe(idioma), { month: "long", year: "numeric", timeZone: "UTC" });
}

/** «7 jun» en el idioma de la página. */
export function diaCorto(idioma: Idioma, isoFecha: string): string {
  return fecha(isoFecha).toLocaleDateString(localeDe(idioma), { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Los lunes del mes (cada semana de salida empieza en lunes). */
export function lunesDelMes(mes: Mes): string[] {
  const d = fecha(`${mes}-01`);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  const lunes: string[] = [];
  while (iso(d).startsWith(mes)) {
    lunes.push(iso(d));
    d.setUTCDate(d.getUTCDate() + 7);
  }
  return lunes;
}

/** Día aproximado de llegada a Santiago saliendo ese día, a ritmo moderado. */
export function llegadaAproximada(salida: string, km: number): string {
  const d = fecha(salida);
  d.setUTCDate(d.getUTCDate() + Math.ceil(km / RITMO_KMDIA.moderado) - 1);
  return iso(d);
}

export type Temporada = "baja" | "media" | "alta" | "tranquila";

/** Rutas con muchos menos peregrinos que el Francés durante todo el año. */
const TRANQUILAS = ["plata", "invierno"];

/** Temporada orientativa (marzo baja; abril, mayo y octubre media; junio a septiembre alta). */
export function temporada(rutaId: string, mes: Mes): Temporada {
  if (TRANQUILAS.includes(rutaId)) return "tranquila";
  const m = Number(mes.slice(5));
  if (m >= 6 && m <= 9) return "alta";
  if (m === 3) return "baja";
  return "media";
}

/** Rutas cuyos meses se ofrecen a Google, y en qué idiomas. */
const RUTAS_EN_BUSCADORES = ["frances", "portugues", "plata"];

/**
 * Idiomas en los que una página de mes sale en los buscadores. Eran 648 muy
 * parecidas: solo se ofrecen las de más interés; las demás se pueden visitar,
 * pero llevan noindex y no van en el sitemap.
 */
export function idiomasIndexables(rutaId: string): Idioma[] {
  return RUTAS_EN_BUSCADORES.includes(rutaId) ? IDIOMAS.map((i) => i.k).filter((k) => k === "es" || k === "en") : [];
}
