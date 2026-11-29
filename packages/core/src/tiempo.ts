import { tr } from "./i18n";

/**
 * El tiempo de la etapa (previsión de Open-Meteo, datos CC BY 4.0). Solo se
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

/** Códigos meteorológicos de la OMM (los que usa Open-Meteo) agrupados. */
export function claseTiempo(codigo: number): ClaseTiempo {
  if (codigo <= 1) return "sol";
  if (codigo <= 3) return "nubes";
  if (codigo === 45 || codigo === 48) return "niebla";
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86) return "nieve";
  if (codigo >= 95) return "tormenta";
  return "lluvia";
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

/** URL de la previsión diaria de Open-Meteo para unas coordenadas. */
export function urlPrevision(lat: number, lon: number): string {
  const p = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "Europe/Madrid",
    forecast_days: "1",
  });
  return `https://api.open-meteo.com/v1/forecast?${p.toString()}`;
}

/** Lee la respuesta de Open-Meteo; null si no trae lo esperado. */
export function leerPrevision(json: unknown): TiempoDia | null {
  const d = (json as { daily?: Record<string, unknown[]> } | null)?.daily;
  const codigo = d?.weather_code?.[0];
  const max = d?.temperature_2m_max?.[0];
  const min = d?.temperature_2m_min?.[0];
  if (typeof codigo !== "number" || typeof max !== "number" || typeof min !== "number") return null;
  const lluvia = d?.precipitation_probability_max?.[0];
  return { clase: claseTiempo(codigo), max: Math.round(max), min: Math.round(min), lluvia: typeof lluvia === "number" ? lluvia : null };
}
