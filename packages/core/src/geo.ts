import { etapasDeRuta } from "./data";

/**
 * Utilidades de mapa. Las coordenadas del usuario (si las da) se usan solo en
 * su dispositivo para centrar el mapa, sugerirle su etapa o calcular en qué zona
 * está: nunca se envían.
 */

export type PuntoRuta = {
  /** Número de etapa que termina en este punto (0 = salida de la ruta). */
  orden: number;
  nombre: string;
  lat: number;
  lon: number;
};

/** Distancia en km entre dos coordenadas (fórmula del haversine). */
export function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * El punto de la ruta más cercano a una posición, con su distancia. Sirve para
 * decir «estás cerca de Estella» y proponer la etapa del día.
 */
export function puntoMasCercano(
  puntos: PuntoRuta[],
  lat: number,
  lon: number,
): { punto: PuntoRuta; km: number } | null {
  let mejor: { punto: PuntoRuta; km: number } | null = null;
  for (const p of puntos) {
    const km = distanciaKm(lat, lon, p.lat, p.lon);
    if (!mejor || km < mejor.km) mejor = { punto: p, km };
  }
  return mejor;
}

/** Más lejos de la ruta que esto no se considera que estés en ella. */
export const EN_RUTA_KM = 30;

/** Tramos que forman una zona. Fijas, para que probando no se pueda afinar más. */
const TRAMOS_POR_ZONA = 3;

/**
 * La zona de la ruta en la que estás (bloques de 3 tramos), o null si estás
 * lejos. Es lo único que se envía al buscar gente cerca.
 */
export function zonaCercana(rutaId: string, lat: number, lon: number): number | null {
  const c = puntoMasCercano(puntosDeRuta(rutaId), lat, lon);
  return c && c.km < EN_RUTA_KM ? Math.floor(c.punto.orden / TRAMOS_POR_ZONA) : null;
}

/** Radio para dar por llegada una etapa: el centro del pueblo y sus albergues. */
export const RADIO_LLEGADA_KM = 1;

/**
 * Si la posición está a menos de `radioKm` del final de una etapa (no de la
 * salida de la ruta), devuelve esa etapa. Solo se usa en el dispositivo para
 * sellar la credencial; la posición no sale de él.
 */
export function etapaAlcanzada(
  puntos: PuntoRuta[],
  lat: number,
  lon: number,
  radioKm = RADIO_LLEGADA_KM,
): PuntoRuta | null {
  const c = puntoMasCercano(puntos.filter((p) => p.orden > 0), lat, lon);
  return c && c.km <= radioKm ? c.punto : null;
}

/** Enlace a Google Maps con el recorrido a pie entre dos puntos (gratis, sin clave). */
export function enlaceGoogleMaps(desde: PuntoRuta, hasta: PuntoRuta): string {
  const q = new URLSearchParams({
    api: "1",
    origin: `${desde.lat},${desde.lon}`,
    destination: `${hasta.lat},${hasta.lon}`,
    travelmode: "walking",
  });
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

/**
 * Puntos del recorrido para el mapa: la salida y el final de cada etapa. Se
 * saltan los que no tienen coordenadas (p. ej. un embalse en mitad de etapa).
 */
export function puntosDeRuta(rutaId: string): PuntoRuta[] {
  const etapas = etapasDeRuta(rutaId);
  const puntos: PuntoRuta[] = [];
  const primera = etapas[0];
  if (primera?.latFrom != null && primera.lonFrom != null) {
    puntos.push({ orden: 0, nombre: primera.from, lat: primera.latFrom, lon: primera.lonFrom });
  }
  for (const e of etapas) {
    if (e.lat != null && e.lon != null) puntos.push({ orden: e.orden, nombre: e.to, lat: e.lat, lon: e.lon });
  }
  return puntos;
}

/** Límites de un mapa (grados): oeste, sur, este, norte. */
export type Limites = { oeste: number; sur: number; este: number; norte: number };

/**
 * ¿Cabe toda la ruta dentro de estos límites? Sirve para decidir si el mapa
 * propio (un recorte de la zona de los Caminos) cubre la ruta o hay que usar
 * el de OpenStreetMap.
 */
export function rutaDentroDe(limites: Limites, puntos: readonly { lat: number; lon: number }[]): boolean {
  if (puntos.length === 0) return false;
  return puntos.every(
    (p) => p.lon >= limites.oeste && p.lon <= limites.este && p.lat >= limites.sur && p.lat <= limites.norte,
  );
}
