import type { Conexion } from "./comunidad";

/**
 * La etapa de hoy, en un solo sitio para todas las pantallas. Al cambiarla se
 * ve al momento; si el servidor no la acepta, vuelve la anterior.
 */

export type EstadoEtapaHoy = {
  /** `undefined`: aún no se sabe. `null`: hoy no la has marcado. */
  etapa: number | null | undefined;
  /** Sube con cada cambio ya guardado: para volver a pedir lo que depende de la etapa. */
  guardadas: number;
};

type Dependencias = {
  /** La etapa guardada; `undefined` si no se ha podido saber (p. ej. sin red). */
  leer: () => Promise<number | null | undefined>;
  /** Guarda la etapa (null: quitarla). Falla si el servidor no la acepta. */
  guardar: (etapa: number | null) => Promise<void>;
  /** El día de hoy (AAAA-MM-DD). */
  hoy: () => string;
  ahora?: () => number;
};

/** Al volver a una pantalla no se pregunta otra vez si se ha mirado o cambiado hace menos. */
export const REPASO_ETAPA_MS = 10_000;

export function crearEtapaHoy({ leer, guardar, hoy, ahora = Date.now }: Dependencias) {
  let estado: EstadoEtapaHoy = { etapa: undefined, guardadas: 0 };
  let persona: string | null = null;
  let ruta: string | null = null;
  let dia = "";
  let ultima = 0;
  /** Una respuesta pedida antes del último cambio ya no vale. */
  let version = 0;
  const oyentes = new Set<() => void>();

  function poner(etapa: EstadoEtapaHoy["etapa"], guardada = false) {
    dia = hoy();
    if (!guardada && etapa === estado.etapa) return;
    estado = { etapa, guardadas: estado.guardadas + (guardada ? 1 : 0) };
    oyentes.forEach((f) => f());
  }

  async function cargar() {
    const mia = ++version;
    ultima = ahora();
    const leida = await leer().catch(() => undefined);
    if (mia !== version) return;
    if (leida !== undefined) poner(leida);
    // Sin respuesta: se queda la que ya se veía, si es de hoy.
    else if (estado.etapa === undefined || dia !== hoy()) poner(null);
  }

  return {
    ver: () => estado,
    suscribir(f: () => void) {
      oyentes.add(f);
      return () => {
        oyentes.delete(f);
      };
    },
    /** Al mostrar una pantalla: la pide si hace falta. */
    async repasar(quien: string, rutaId: string) {
      if (quien !== persona) {
        persona = quien;
        ruta = rutaId;
        poner(undefined);
        return cargar();
      }
      if (rutaId !== ruta) {
        // Al cambiar de ruta el servidor quita la etapa; la ruta se guarda un poco después.
        ruta = rutaId;
        version++;
        ultima = ahora();
        poner(null);
        return;
      }
      if (dia !== hoy() || ahora() - ultima >= REPASO_ETAPA_MS) return cargar();
    },
    /** El servidor ya la ha quitado (p. ej. al empezar otro Camino). */
    quitada() {
      version++;
      ultima = ahora();
      poner(null, true);
    },
    async cambiar(etapa: number | null) {
      const anterior = estado.etapa;
      const mia = ++version;
      ultima = ahora();
      poner(etapa);
      try {
        await guardar(etapa);
      } catch (e) {
        if (mia === version) {
          poner(anterior);
          void cargar();
        }
        throw e;
      }
      if (mia === version) {
        ultima = ahora();
        poner(etapa, true);
      }
    },
  };
}

/** Tus conexiones que hoy están en tu ruta, a una etapa o menos. Sin tu etapa marcada, ninguna. */
export function conexionesCerca<T extends Pick<Conexion, "ruta_id" | "etapa_hoy">>(
  conexiones: T[],
  rutaId: string,
  etapa: number | null,
): T[] {
  if (etapa === null) return [];
  return conexiones.filter((c) => c.ruta_id === rutaId && c.etapa_hoy !== null && Math.abs(c.etapa_hoy - etapa) <= 1);
}

/** Cuánta gente hay hoy en tu etapa y las de al lado (cifras por tramos y sin nombres; 0 si son pocos). */
export function peregrinosCerca(recuentos: ReadonlyMap<number, number>, etapa: number | null): number {
  if (etapa === null) return 0;
  return [etapa - 1, etapa, etapa + 1].reduce((a, e) => a + (recuentos.get(e) ?? 0), 0);
}
