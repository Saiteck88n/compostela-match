import { tr } from "./i18n";

/**
 * El tiempo de la etapa (previsión del Instituto Meteorológico de Noruega,
 * MET Norway: gratuita también para uso comercial, con atribución). Solo se
 * piden las coordenadas del final de la etapa, nunca la posición de nadie.
 */

export type ClaseTiempo = "sol" | "nubes" | "niebla" | "lluvia" | "nieve" | "tormenta";

export type TiempoDia = {
  clase: ClaseTiempo;
  max: number;
  min: number;
  /** Probabilidad de lluvia (%), si la da la previsión. */
  lluvia: number | null;
};

/** Símbolo de MET Norway («lightrainshowers_day», «fog»…) agrupado. */
export function claseSimbolo(simbolo: string): ClaseTiempo {
  if (simbolo.includes("thunder")) return "tormenta";
  if (simbolo.includes("snow") || simbolo.includes("sleet")) return "nieve";
  if (simbolo.includes("rain")) return "lluvia";
  if (simbolo.startsWith("fog")) return "niebla";
  if (simbolo.startsWith("clearsky") || simbolo.startsWith("fair")) return "sol";
  return "nubes";
}

export function textoTiempo(c: ClaseTiempo): string {
  switch (c) {
    case "sol":
      return tr("Despejado");
    case "nubes":
      return tr("Nubes y claros");
    case "niebla":
      return tr("Niebla");
    case "lluvia":
      return tr("Lluvia");
    case "nieve":
      return tr("Nieve");
    case "tormenta":
      return tr("Tormenta");
  }
}

/** Consejo corto según la previsión (o null si no hace falta). */
export function consejoTiempo(t: TiempoDia): string | null {
  if (t.clase === "tormenta") return tr("Hay tormenta prevista: evita las zonas altas y despejadas.");
  if (t.max >= 30) return tr("Hará calor: sal temprano y lleva agua de sobra.");
  if (t.clase === "nieve" || t.min <= 0) return tr("Puede helar o nevar: abrígate y ojo con los tramos de montaña.");
  if ((t.lluvia ?? 0) >= 60 || t.clase === "lluvia") return tr("Lleva chubasquero y cubre la mochila.");
  return null;
}

/** URL de la previsión de MET Norway (como mucho 4 decimales, lo piden sus condiciones). */
export function urlPrevision(lat: number, lon: number): string {
  const p = new URLSearchParams({ lat: lat.toFixed(4), lon: lon.toFixed(4) });
  return `https://api.met.no/weatherapi/locationforecast/2.0/complete?${p.toString()}`;
}

type Hora = {
  time?: string;
  data?: {
    instant?: { details?: { air_temperature?: number } };
    next_1_hours?: { summary?: { symbol_code?: string }; details?: { probability_of_precipitation?: number } };
  };
};

/** Fecha (AAAA-MM-DD) y hora en la España peninsular. */
function enMadrid(d: Date): { dia: string; hora: number } {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { dia: `${v("year")}-${v("month")}-${v("day")}`, hora: Number(v("hour")) };
}

/**
 * Resume las horas de hoy (de 8 a 20 h, que es cuando se camina) en un día:
 * máxima, mínima, el tiempo que más se repite (la tormenta o la lluvia mandan
 * aunque sean pocas horas) y la mayor probabilidad de lluvia. null si no
 * quedan horas de hoy en la previsión.
 */
export function leerPrevision(json: unknown, ahora: Date = new Date()): TiempoDia | null {
  const serie = (json as { properties?: { timeseries?: Hora[] } } | null)?.properties?.timeseries;
  if (!Array.isArray(serie)) return null;
  const hoy = enMadrid(ahora).dia;
  const deHoy = serie.filter((h) => h.time && enMadrid(new Date(h.time)).dia === hoy);
  const deDia = deHoy.filter((h) => {
    const hora = enMadrid(new Date(h.time!)).hora;
    return hora >= 8 && hora <= 20;
  });
  const horas = deDia.length > 0 ? deDia : deHoy;
  const temps = horas.map((h) => h.data?.instant?.details?.air_temperature).filter((t): t is number => typeof t === "number");
  if (temps.length === 0) return null;
  const cuenta: Record<ClaseTiempo, number> = { sol: 0, nubes: 0, niebla: 0, lluvia: 0, nieve: 0, tormenta: 0 };
  let lluvia: number | null = null;
  for (const h of horas) {
    const s = h.data?.next_1_hours?.summary?.symbol_code;
    if (s) cuenta[claseSimbolo(s)]++;
    const p = h.data?.next_1_hours?.details?.probability_of_precipitation;
    if (typeof p === "number") lluvia = Math.max(lluvia ?? 0, Math.round(p));
  }
  const clase: ClaseTiempo =
    cuenta.tormenta >= 1
      ? "tormenta"
      : cuenta.nieve >= 2
        ? "nieve"
        : cuenta.lluvia >= 2
          ? "lluvia"
          : (["sol", "nubes", "niebla"] as const).reduce((a, b) => (cuenta[b] > cuenta[a] ? b : a));
  return { clase, max: Math.round(Math.max(...temps)), min: Math.round(Math.min(...temps)), lluvia };
}
