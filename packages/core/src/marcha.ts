import { distanciaKm } from "./geo";
import { tr } from "./i18n";
import type { Modo } from "./types";

/**
 * Etapa en marcha: cronómetro, distancia y ritmo mientras caminas. Todo se
 * calcula en el móvil. La posición solo vive en memoria: lo que se guarda (en
 * el propio móvil) son kilómetros y tiempos, nunca coordenadas.
 */

export type Marcha = {
  rutaId: string;
  /** Etapa en la que acaba el día. */
  orden: number;
  desde: string;
  hasta: string;
  modo: Modo;
  /** Kilómetros de la etapa según la ruta. */
  kmEtapa: number;
  /** Cuándo empezó (ms). */
  inicio: number;
  /** Tiempo ya contado antes de la última pausa (ms). */
  acumulado: number;
  /** Desde cuándo corre el cronómetro (ms), o null en pausa. */
  corre: number | null;
  km: number;
  /** Segundos que costó cada kilómetro completo. */
  parciales: number[];
};

/** Lo que se mide: una etapa, o un entrenamiento (sin pueblos ni kilómetros por delante). */
export type QueMedir = Pick<Marcha, "rutaId" | "orden" | "desde" | "hasta" | "modo" | "kmEtapa">;

export const entrenamiento = (rutaId: string, modo: Modo): QueMedir => ({ rutaId, orden: 0, desde: "", hasta: "", modo, kmEtapa: 0 });

export const esEntrenamiento = (m: Pick<Marcha, "hasta">) => !m.hasta;

export const nombreMarcha = (m: Pick<Marcha, "desde" | "hasta">) =>
  esEntrenamiento(m) ? tr("Entrenamiento") : `${m.desde} → ${m.hasta}`;

/** Una lectura del GPS. */
export type Lectura = { lat: number; lon: number; t: number; precision: number | null };

/** Una caminata terminada, para el historial del móvil. */
export type Caminata = Pick<Marcha, "rutaId" | "orden" | "desde" | "hasta" | "modo" | "inicio" | "km" | "parciales"> & {
  segundos: number;
};

export const MAX_CAMINATAS = 60;

/** Peor que esto, la lectura no sirve para medir (m). */
const PRECISION_MAX_M = 50;
/** Con la ubicación «aproximada» del móvil, todas las lecturas son así. */
export const lecturaImprecisa = (l: Lectura) => l.precision !== null && l.precision > PRECISION_MAX_M;
/** Moverse menos que esto es temblor del GPS (m). */
const PASO_MIN_M = 15;
/** Más rápido que esto no es caminar (o pedalear): un salto del GPS o un coche. */
const KMH_MAX: Record<Modo, number> = { pie: 12, bici: 60 };

export function empezarMarcha(e: QueMedir, ahora: number): Marcha {
  return { ...e, inicio: ahora, acumulado: 0, corre: ahora, km: 0, parciales: [] };
}

export const pausarMarcha = (m: Marcha, ahora: number): Marcha => ({ ...m, acumulado: tiempoMarcha(m, ahora), corre: null });

export const seguirMarcha = (m: Marcha, ahora: number): Marcha => (m.corre === null ? { ...m, corre: ahora } : m);

/** Nadie camina tanto seguido: se quedó encendido. */
const MAX_SEGUIDO_MS = 16 * 3_600_000;

/** Pausa una marcha olvidada, sin contar más que el máximo seguido. */
export const pausarSiOlvidada = (m: Marcha, ahora: number): Marcha =>
  m.corre !== null && ahora - m.corre > MAX_SEGUIDO_MS ? pausarMarcha(m, m.corre + MAX_SEGUIDO_MS) : m;

/** Tiempo caminado, sin las pausas (ms). */
export const tiempoMarcha = (m: Marcha, ahora: number) => m.acumulado + (m.corre === null ? 0 : Math.max(0, ahora - m.corre));

/**
 * Suma una lectura del GPS. `ultima` es la última lectura buena (null al
 * empezar, tras una pausa o al reabrir la app). Devuelve la marcha y la lectura
 * desde la que medir la próxima vez.
 */
export function sumarLectura(m: Marcha, ultima: Lectura | null, l: Lectura): { marcha: Marcha; ultima: Lectura | null } {
  if (m.corre === null) return { marcha: m, ultima: null };
  // Una posición guardada de antes de empezar (o de la pausa) sumaría ese trayecto.
  if (l.t < m.corre) return { marcha: m, ultima };
  if (lecturaImprecisa(l)) return { marcha: m, ultima };
  if (!ultima || l.t <= ultima.t) return { marcha: m, ultima: ultima ?? l };
  const tramo = distanciaKm(ultima.lat, ultima.lon, l.lat, l.lon);
  if (tramo * 1000 < Math.max(PASO_MIN_M, l.precision ?? 0)) return { marcha: m, ultima };
  // Demasiado rápido: no se cuenta, y se vuelve a medir desde aquí.
  if (tramo / ((l.t - ultima.t) / 3_600_000) > KMH_MAX[m.modo]) return { marcha: m, ultima: l };

  const km = m.km + tramo;
  const parciales = [...m.parciales];
  const antes = tiempoMarcha(m, ultima.t);
  const ahora = tiempoMarcha(m, l.t);
  while (parciales.length < Math.floor(km)) {
    // El momento de pasar cada kilómetro, a paso constante dentro del tramo.
    const cuando = antes + ((parciales.length + 1 - m.km) / tramo) * (ahora - antes);
    const contados = parciales.reduce((a, s) => a + s, 0);
    parciales.push(Math.max(1, Math.round(cuando / 1000) - contados));
  }
  return { marcha: { ...m, km, parciales }, ultima: l };
}

/** Lo que queda según los kilómetros de la etapa (aproximado). */
export const kmQueFaltan = (m: Pick<Marcha, "km" | "kmEtapa">) => Math.max(0, m.kmEtapa - m.km);

/** Minutos por kilómetro, o null si aún no hay bastante para medirlo. */
export const ritmoMarcha = (km: number, ms: number) => (km < 0.2 ? null : ms / 60_000 / km);

/** «1:05:09» o «5:09». */
export function textoReloj(ms: number): string {
  const s = Math.floor(ms / 1000);
  const dos = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${dos(m)}:${dos(s % 60)}` : `${m}:${dos(s % 60)}`;
}

/** Ritmo en minutos por kilómetro: «12:30». */
export const textoRitmo = (minPorKm: number) => textoReloj(Math.round(minPorKm * 60) * 1000);

/** Milisegundos que faltan para llegar a este ritmo, o null si no se sabe. */
export function tiempoQueFalta(m: Marcha, ahora: number): number | null {
  const r = ritmoMarcha(m.km, tiempoMarcha(m, ahora));
  return r === null ? null : r * 60_000 * kmQueFaltan(m);
}

export function terminarMarcha(m: Marcha, ahora: number): Caminata {
  const { rutaId, orden, desde, hasta, modo, inicio, km, parciales } = m;
  return { rutaId, orden, desde, hasta, modo, inicio, km, parciales, segundos: Math.round(tiempoMarcha(m, ahora) / 1000) };
}

/** Lo guardado en el móvil puede venir de otra versión: si no cuadra, se ignora. */
export function leerMarcha(texto: string | null): Marcha | null {
  const m = deTexto(texto) as Marcha | null;
  return m &&
    typeof m === "object" &&
    [m.inicio, m.acumulado, m.km, m.kmEtapa, m.orden].every(Number.isFinite) &&
    (m.corre === null || Number.isFinite(m.corre)) &&
    vale(m)
    ? m
    : null;
}

export function leerCaminatas(texto: string | null): Caminata[] {
  const l = deTexto(texto);
  return Array.isArray(l) ? l.filter((c) => c && [c.km, c.segundos, c.inicio].every(Number.isFinite) && vale(c)) : [];
}

const vale = (m: Pick<Marcha, "modo" | "desde" | "hasta" | "parciales">) =>
  m.modo in KMH_MAX &&
  typeof m.desde === "string" &&
  typeof m.hasta === "string" &&
  Array.isArray(m.parciales) &&
  m.parciales.every(Number.isFinite);

function deTexto(texto: string | null): unknown {
  try {
    return texto ? JSON.parse(texto) : null;
  } catch {
    return null;
  }
}

/** Un chat con mensajes sin leer, para la ventana flotante. `ruta` es la pantalla que lo abre. */
export type ChatNuevo = { nombre: string; cuantos: number; ruta: string };

export const MAX_CHATS_BURBUJA = 3;

/**
 * Lo que la ventana flotante enseña de los chats: el total y los que más
 * mensajes tienen. Nunca el texto. Con el bloqueo de la app puesto (`reservado`)
 * tampoco los nombres, porque se ve encima de otras apps.
 */
export function chatsBurbuja(chats: ChatNuevo[], reservado: boolean): { total: number; chats: ChatNuevo[] } {
  const nuevos = chats.filter((c) => c.cuantos > 0);
  return {
    total: nuevos.reduce((a, c) => a + c.cuantos, 0),
    chats: reservado ? [] : nuevos.sort((a, b) => b.cuantos - a.cuantos).slice(0, MAX_CHATS_BURBUJA),
  };
}
