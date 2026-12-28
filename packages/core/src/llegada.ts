import { tr } from "./i18n";
import type { Stage } from "./types";

/**
 * Llegada y cierre del viaje: el resumen de tu Camino (etapas selladas, km y
 * días) para celebrarlo al llegar y para recordarlo después.
 */
export type ResumenCamino = {
  /** Etapas selladas desde tu etapa de salida. */
  selladas: number;
  total: number;
  km: number;
  /** Días desde que saliste hasta hoy (o hasta el último día del viaje). */
  dias: number;
  /** Pueblo de llegada de la última etapa de la ruta. */
  llegada: string;
  /** ¿Está sellada la última etapa? */
  completo: boolean;
  /** ¿Ha pasado ya la fecha de fin del viaje? */
  terminado: boolean;
};

const DIA_MS = 864e5;
const dia = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();

export function resumenCamino(opciones: {
  etapas: Stage[];
  desde: number;
  sellos: number[];
  fechaInicio: string;
  diasViaje: number;
  hoy: string;
}): ResumenCamino {
  const { etapas, desde, sellos, fechaInicio, diasViaje, hoy } = opciones;
  const visibles = etapas.filter((e) => e.orden >= desde).sort((a, b) => a.orden - b.orden);
  const selladas = visibles.filter((e) => sellos.includes(e.orden));
  const ultima = visibles[visibles.length - 1];
  const transcurridos = fechaInicio ? Math.round((dia(hoy) - dia(fechaInicio)) / DIA_MS) : NaN;
  const terminado = Number.isFinite(transcurridos) && transcurridos > diasViaje;
  const dias = Number.isFinite(transcurridos) ? Math.max(1, Math.min(transcurridos + 1, diasViaje + 1)) : 0;
  return {
    selladas: selladas.length,
    total: visibles.length,
    km: Math.round(selladas.reduce((a, e) => a + e.km, 0)),
    dias,
    llegada: ultima?.to ?? "",
    completo: !!ultima && sellos.includes(ultima.orden),
    terminado,
  };
}

/** ¿Se enseña el resumen? Al sellar la última etapa, o al acabar el viaje si hay algún sello. */
export function mostrarResumenCamino(r: ResumenCamino): boolean {
  return r.completo || (r.terminado && r.selladas > 0);
}

/** Texto para compartir (sin datos de nadie más). */
export function textoCompartirCamino(r: ResumenCamino, ruta: string): string {
  return r.completo
    ? tr("¡He llegado a {lugar}! {ruta}: {n} etapas y {km} km en {dias} días. ¡Buen Camino!", {
        lugar: r.llegada,
        ruta,
        n: r.selladas,
        km: r.km,
        dias: r.dias,
      })
    : tr("Mi {ruta}: {n} etapas y {km} km. ¡Buen Camino!", { ruta, n: r.selladas, km: r.km });
}

/** Un viaje anterior guardado en «Tus Caminos» (solo lo ves tú). */
export type CaminoHecho = {
  id: number;
  ruta_id: string;
  desde: number;
  fecha_inicio: string | null;
  dias: number | null;
  etapas: number[];
};

/** Etapas y km de un viaje guardado (todas las selladas, también las de antes de la salida). */
export function cifrasCamino(c: CaminoHecho, etapas: Stage[]): { selladas: number; km: number } {
  return {
    selladas: c.etapas.length,
    km: Math.round(etapas.filter((e) => c.etapas.includes(e.orden)).reduce((a, e) => a + e.km, 0)),
  };
}

export type NuevoViaje = { rutaId: string; etapa: number; fechaInicio: string; dias: number };

/** Punto de partida para preparar otro Camino: la misma ruta desde el principio y sin fecha. */
export function viajeEnBlanco(rutaId: string, dias: number, primeraEtapa = 1): NuevoViaje {
  return { rutaId, etapa: primeraEtapa, fechaInicio: "", dias };
}
