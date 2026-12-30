import type { Mes } from "./meses";

/**
 * Tiempo normal de cada mes en ciudades de cada ruta. Son los valores
 * climatológicos normales de AEMET, 1981-2010 (Pontevedra desde 1985 y Cáceres
 * desde 1982), de marzo a octubre: [máxima media °C, mínima media °C, días de
 * lluvia (1 mm o más)]. Consultados el 30/12/2026 en
 * https://www.aemet.es/es/serviciosclimaticos/datosclimatologicos/valoresclimatologicos
 */
type Valores = readonly [maxima: number, minima: number, lluvia: number];
type Estacion = { nombre: string; aemet: string; meses: readonly Valores[] };

const ESTACIONES = {
  sanSebastian: { nombre: "San Sebastián", aemet: "1024E", meses: [[13.4, 7.2, 12.4], [14.5, 8.1, 13.4], [17.7, 11.1, 12.2], [20, 13.8, 10.6], [21.8, 16, 9.8], [22.5, 16.5, 10.5], [21.1, 14.8, 10.1], [18.5, 12.4, 11.8]] },
  bilbao: { nombre: "Bilbao", aemet: "1082", meses: [[16.5, 6.4, 10.5], [17.6, 7.6, 12.5], [20.8, 10.6, 10.5], [23.4, 13.4, 7.2], [25.4, 15.4, 7], [26, 15.7, 7.9], [24.6, 13.8, 8.3], [21.4, 11.4, 10.8]] },
  santander: { nombre: "Santander", aemet: "1109", meses: [[15.7, 7, 9.9], [16.6, 8.3, 11.9], [19.1, 11.1, 10.4], [21.6, 13.9, 7.6], [23.6, 16, 7.3], [24.2, 16.4, 7.6], [22.8, 14.4, 8.9], [20.3, 11.8, 11.1]] },
  oviedo: { nombre: "Oviedo", aemet: "1249I", meses: [[14.9, 6.1, 10.4], [15.7, 6.8, 12.2], [18.2, 9.5, 12.1], [20.9, 12.4, 8.3], [22.8, 14.5, 7.3], [23.3, 14.8, 7.8], [22.1, 13.1, 7.9], [18.7, 10.4, 11.3]] },
  lugo: { nombre: "Lugo", aemet: "1505", meses: [[15.2, 3, 11.2], [15.7, 4.3, 14], [19.3, 7.2, 11.6], [22.3, 9.9, 6.6], [24.4, 12, 4.6], [25.2, 11.8, 5.2], [23, 9.8, 7.7], [18.3, 7.6, 13.6]] },
  coruna: { nombre: "A Coruña", aemet: "1387", meses: [[15.5, 9.2, 11.5], [16.2, 9.9, 13.3], [18.1, 12, 11.1], [20.6, 14.3, 6.7], [22.1, 15.9, 5.5], [22.8, 16.4, 5.7], [22, 15.2, 7.9], [19.1, 13, 12.9]] },
  santiago: { nombre: "Santiago de Compostela", aemet: "1428", meses: [[15, 5.4, 12.8], [16.1, 6.2, 14.4], [18.6, 8.5, 12.7], [22.2, 11.3, 7.6], [24.3, 13, 5.7], [24.7, 13.3, 5.5], [22.8, 11.9, 8.4], [18.1, 9.5, 14]] },
  pontevedra: { nombre: "Pontevedra", aemet: "1484C", meses: [[16.9, 7.8, 11.2], [17.6, 8.4, 14.2], [20.6, 10.9, 12], [23.8, 13.4, 7], [25.9, 14.9, 5.1], [26, 15.2, 5.5], [23.7, 13.8, 8.4], [19.6, 11.7, 13.6]] },
  vigo: { nombre: "Vigo", aemet: "1495", meses: [[15.7, 7.3, 11.6], [16.6, 8.2, 13.5], [18.8, 10.4, 12.4], [22.5, 13.2, 6.9], [24.4, 14.8, 5], [24.7, 15, 4.7], [22.8, 13.8, 7.8], [18.8, 11.2, 13.1]] },
  pamplona: { nombre: "Pamplona", aemet: "9263D", meses: [[14.6, 3.7, 7.7], [16.4, 5.3, 9.7], [20.8, 8.6, 9.2], [25.2, 11.9, 5.8], [28.2, 14.2, 4.3], [28.3, 14.5, 4.7], [24.5, 12, 5.7], [19.3, 8.9, 8.6]] },
  logrono: { nombre: "Logroño", aemet: "9170", meses: [[15.9, 4.6, 4.7], [17.8, 6.3, 7.4], [22, 9.7, 8], [26.9, 13.3, 5.2], [30.1, 15.6, 3.7], [29.8, 15.6, 3.4], [25.8, 12.9, 3.9], [20.1, 9.2, 6.5]] },
  burgos: { nombre: "Burgos", aemet: "2331", meses: [[12.9, 1.1, 6.1], [14.4, 2.7, 9.2], [18.4, 5.9, 9.3], [23.7, 9.2, 5.7], [27.6, 11.5, 3.6], [27.5, 11.5, 3.4], [23.3, 8.9, 5.3], [17.2, 5.9, 8.3]] },
  leon: { nombre: "León", aemet: "2661", meses: [[13.3, 1.9, 5.6], [14.8, 3.3, 7.7], [18.6, 6.6, 8.8], [24, 10.2, 4.6], [27.4, 12.2, 2.8], [26.9, 12.3, 2.7], [22.9, 10.1, 4.5], [16.7, 6.7, 8.2]] },
  ponferrada: { nombre: "Ponferrada", aemet: "1549", meses: [[15.9, 4, 7.7], [17.6, 5.7, 9.1], [21.2, 8.7, 9.6], [26.4, 12.3, 5], [29.4, 14.2, 3.4], [29, 13.8, 3.7], [24.9, 11.5, 5.9], [18.5, 8.3, 10.1]] },
  sevilla: { nombre: "Sevilla", aemet: "5783", meses: [[21.9, 9.2, 4.3], [23.4, 11.1, 6.1], [27.2, 14.2, 3.7], [32.2, 18, 1.3], [36, 20.3, 0.2], [35.5, 20.4, 0.5], [31.7, 18.2, 2.4], [26, 14.4, 6.1]] },
  caceres: { nombre: "Cáceres", aemet: "3469A", meses: [[17.7, 6.7, 5], [19.3, 8.3, 7.2], [23.7, 11.5, 6.5], [29.9, 16, 2.6], [33.7, 18.8, 0.7], [33.2, 18.7, 1], [28.8, 16, 3.5], [22, 11.9, 7.5]] },
  salamanca: { nombre: "Salamanca", aemet: "2867", meses: [[14.9, 1.7, 4.7], [16.5, 3.8, 7.4], [20.6, 7.3, 7.9], [26.6, 11, 3.8], [30, 12.9, 1.8], [29.5, 12.6, 1.9], [25.1, 10, 4.2], [18.9, 6.4, 7.1]] },
  ourense: { nombre: "Ourense", aemet: "1690A", meses: [[18.7, 5, 8.4], [19.8, 6.7, 11.1], [22.9, 9.5, 9.5], [27.5, 12.8, 4.6], [30.2, 14.8, 2.9], [30.6, 14.5, 3.3], [27.5, 12.3, 5.8], [21.7, 9.6, 10.4]] },
} as const satisfies Record<string, Estacion>;

/** En orden de paso. De los tramos de Portugal y Francia no hay datos aquí. */
const POR_RUTA: Record<string, readonly (keyof typeof ESTACIONES)[]> = {
  frances: ["pamplona", "logrono", "burgos", "leon", "ponferrada", "santiago"],
  portugues: ["pontevedra", "santiago"],
  "portugues-costa": ["vigo", "pontevedra", "santiago"],
  ingles: ["coruna", "santiago"],
  primitivo: ["oviedo", "lugo", "santiago"],
  norte: ["sanSebastian", "bilbao", "santander", "santiago"],
  plata: ["sevilla", "caceres", "salamanca", "ourense", "santiago"],
  invierno: ["ponferrada", "santiago"],
  finisterre: ["santiago"],
};

export type Tiempo = { lugar: string; maxima: number; minima: number; lluvia: number };

export function tiempoDeRuta(rutaId: string, mes: Mes): Tiempo[] {
  const i = Number(mes.slice(5)) - 3;
  return (POR_RUTA[rutaId] ?? []).map((k) => {
    const { nombre, meses } = ESTACIONES[k];
    const [maxima, minima, lluvia] = meses[i];
    return { lugar: nombre, maxima, minima, lluvia };
  });
}

/**
 * Aviso de calor según el lugar más caluroso de la ruta. «extremo» (33 °C o
 * más de máxima media) solo sale en la Vía de la Plata en julio y agosto, que
 * varias guías desaconsejan:
 * https://viajecaminodesantiago.com/consejos-peregrinos/camino-santiago-calor-verano/
 * https://santiagoways.com/es/hacer-la-via-de-la-plata-en-verano/
 */
export function calorDeRuta(rutaId: string, mes: Mes): (Tiempo & { nivel: "calor" | "extremo" }) | null {
  const peor = tiempoDeRuta(rutaId, mes).sort((a, b) => b.maxima - a.maxima)[0];
  if (!peor || peor.maxima < 30) return null;
  return { ...peor, nivel: peor.maxima >= 33 ? "extremo" : "calor" };
}
