import { etapasDeRuta, formatNum, kmAlDia, rutaPorId } from "./data";
import type { PuntoRuta } from "./geo";
import { tr } from "./i18n";
import type { Modo, Ritmo, Stage } from "./types";

/**
 * Tu Camino, contado desde donde tú empiezas: tu primera etapa es la 1.
 * Por dentro (servidor, sellos, «hoy estoy en…») se sigue usando el número de
 * etapa de la ruta entera (`orden`); el número propio es solo para enseñarlo.
 */

/** Las etapas que vas a hacer: desde la de salida. Con una salida que no existe, todas. */
export function misEtapas(rutaId: string, desde: number): Stage[] {
  const etapas = etapasDeRuta(rutaId);
  return etapas.some((e) => e.orden === desde) ? etapas.filter((e) => e.orden >= desde) : etapas;
}

/** El pueblo donde acaba la ruta, si esa etapa es la última (marcarla es haber llegado). */
export function llegadaFinal(rutaId: string, orden: number | null): string | null {
  const etapas = etapasDeRuta(rutaId);
  const ultima = etapas[etapas.length - 1];
  return ultima && ultima.orden === orden ? ultima.to : null;
}

/** Km desde tu salida hasta el final de la ruta. */
export function kmDesde(rutaId: string, desde: number): number {
  const etapas = misEtapas(rutaId, desde);
  if (etapas.length === etapasDeRuta(rutaId).length) return rutaPorId(rutaId).km;
  return Math.round(etapas.reduce((a, e) => a + e.km, 0));
}

/** Pueblo de salida de una etapa (null si no la tenemos). */
export function puebloSalida(rutaId: string, etapa: number | null | undefined): string | null {
  return etapasDeRuta(rutaId).find((e) => e.orden === etapa)?.from ?? null;
}

/** «Camino Francés · desde Sarria» (o solo la ruta si no se sabe la salida). */
export function rutaYSalida(rutaId: string, etapa: number | null | undefined): string {
  const ruta = rutaPorId(rutaId).nombre;
  const pueblo = puebloSalida(rutaId, etapa);
  return pueblo ? tr("{ruta} · desde {pueblo}", { ruta, pueblo }) : ruta;
}

/** Opciones para elegir salida: «Sarria · 114 km». */
export function opcionesSalida(rutaId: string): { valor: number; etiqueta: string }[] {
  return etapasDeRuta(rutaId).map((e) => ({
    valor: e.orden,
    etiqueta: `${e.from} · ${formatNum(kmDesde(rutaId, e.orden), 0)} km`,
  }));
}

/**
 * Nombre de una etapa. Con `desde`, lleva tu número («Etapa 1: Sarria →
 * Portomarín»); sin él (p. ej. la etapa de otra persona), solo los pueblos.
 */
export function nombreEtapa(rutaId: string, orden: number, desde?: number): string {
  const e = etapasDeRuta(rutaId).find((x) => x.orden === orden);
  if (!e) return tr("Etapa {n}", { n: orden });
  return desde !== undefined && orden >= desde
    ? tr("Etapa {orden}: {from} → {to}", { orden: orden - desde + 1, from: e.from, to: e.to })
    : `${e.from} → ${e.to}`;
}

/** Los puntos del mapa desde tu salida (el primero es de donde sales). */
export function puntosDesde(puntos: PuntoRuta[], desde: number): PuntoRuta[] {
  const mios = puntos.filter((p) => p.orden >= desde - 1);
  return mios.length > 1 ? mios : puntos;
}

/** Texto de un punto del mapa. En bici no hay número: cada día junta varias etapas. */
export function rotuloPunto(p: PuntoRuta, desde: number, modo: Modo): string {
  if (p.orden <= desde - 1) return tr("Salida: {nombre}", { nombre: p.nombre });
  return modo === "bici" ? p.nombre : tr("Etapa {orden}: {nombre}", { orden: p.orden - desde + 1, nombre: p.nombre });
}

/** Un día de tu Camino: a pie, una etapa; en bici, varias seguidas. */
export type Tramo = Stage & {
  /** Tu número de día o etapa, desde 1. `orden` es la última etapa que incluye. */
  numero: number;
  etapas: Stage[];
};

const unir = (etapas: Stage[], numero: number): Tramo => {
  const ultima = etapas[etapas.length - 1];
  return {
    ...ultima,
    from: etapas[0].from,
    km: Math.round(etapas.reduce((a, e) => a + e.km, 0) * 10) / 10,
    terrain: etapas.length === 1 ? ultima.terrain : "",
    numero,
    etapas,
  };
};

/**
 * Reparte tus etapas por días. En bici se juntan mientras la suma se quede más
 * cerca de los km que haces al día; los finales son siempre finales de etapa,
 * donde hay dónde dormir.
 */
export function tramosDeCamino(etapas: Stage[], modo: Modo, ritmo: Ritmo): Tramo[] {
  if (modo === "pie") return etapas.map((e, i) => unir([e], i + 1));
  const meta = kmAlDia(ritmo, modo);
  const dias: Stage[][] = [];
  let hoy: Stage[] = [];
  let km = 0;
  for (const e of etapas) {
    if (hoy.length && Math.abs(km + e.km - meta) >= Math.abs(km - meta)) {
      dias.push(hoy);
      hoy = [];
      km = 0;
    }
    hoy.push(e);
    km += e.km;
  }
  if (hoy.length) dias.push(hoy);
  return dias.map((d, i) => unir(d, i + 1));
}

/** Pueblos por los que pasas en un día en bici, sin la salida ni la llegada. */
export function pueblosDePaso(t: Tramo): string[] {
  return t.etapas.slice(0, -1).map((e) => e.to);
}

/**
 * Distancia mínima para la Compostela, según la Oficina del Peregrino:
 * https://oficinadelperegrino.com/peregrinacion/la-compostela/
 */
export const KM_COMPOSTELA: Record<Modo, number> = { pie: 100, bici: 200 };

export type EstadoCompostela = {
  /** `justo`: a menos de un 5 % del mínimo, según qué guía se mire. */
  estado: "llega" | "justo" | "corta";
  km: number;
  minimo: number;
  desde: string;
  /** La salida más cercana de esta ruta que sí llega de sobra (null si no hay). */
  sugerida: { etapa: number; pueblo: string; km: number } | null;
};

/** ¿Llega tu Camino al mínimo de la Compostela? null si la ruta no acaba en Santiago. */
export function compostela(rutaId: string, desde: number, modo: Modo): EstadoCompostela | null {
  const etapas = etapasDeRuta(rutaId);
  if (etapas[etapas.length - 1]?.to !== "Santiago de Compostela") return null;
  const minimo = KM_COMPOSTELA[modo];
  const km = kmDesde(rutaId, desde);
  const estado = km < minimo * 0.95 ? "corta" : km < minimo * 1.05 ? "justo" : "llega";
  const mejor =
    estado === "llega" ? undefined : [...etapas].reverse().find((e) => kmDesde(rutaId, e.orden) >= minimo * 1.05);
  return {
    estado,
    km,
    minimo,
    desde: misEtapas(rutaId, desde)[0].from,
    sugerida: mejor ? { etapa: mejor.orden, pueblo: mejor.from, km: kmDesde(rutaId, mejor.orden) } : null,
  };
}
