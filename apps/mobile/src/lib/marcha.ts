import {
  MAX_CAMINATAS,
  empezarMarcha,
  leerCaminatas,
  leerMarcha,
  lecturaImprecisa,
  pausarMarcha,
  seguirMarcha,
  sumarLectura,
  terminarMarcha,
  type Caminata,
  type Lectura,
  type Marcha,
} from "@compostela/core";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";
import { alLeerGps, arrancarGps, pararGps } from "./marcha-gps";

/**
 * Etapa en marcha. La posición se usa solo aquí y no se guarda ni se envía: en
 * el móvil quedan kilómetros y tiempos (sin coordenadas). Vive fuera de las
 * pantallas porque sigue midiendo con el móvil bloqueado; el GPS se para al
 * pausar, al terminar y al cerrar sesión.
 */
const CLAVE = "yagora:marcha";
const CLAVE_HISTORIAL = "yagora:caminatas";
/** Se guarda con el nombre de quien es: otra persona en el mismo móvil no debe verlo. */
const CLAVE_DUENO = "yagora:caminatas-de";

/** Lecturas malas seguidas antes de avisar: alguna suelta es normal. */
const MALAS_PARA_AVISAR = 3;
/** Nadie camina tanto seguido: se quedó encendido. Se pausa solo para no gastar batería. */
const MAX_SEGUIDO_MS = 16 * 3_600_000;

type EstadoMarcha = {
  marcha: Marcha | null;
  historial: Caminata[];
  cargada: boolean;
  sinSenal: boolean;
  imprecisa: boolean;
};
const VACIO: EstadoMarcha = { marcha: null, historial: [], cargada: false, sinSenal: false, imprecisa: false };

let estado = VACIO;
let dueno: string | null = null;
let ultima: Lectura | null = null;
let malas = 0;
const oyentes = new Set<() => void>();

function cambiar(c: Partial<EstadoMarcha>) {
  estado = { ...estado, ...c };
  oyentes.forEach((f) => f());
}

const guardar = (clave: string, valor: unknown): Promise<void> =>
  (valor === null || dueno === null
    ? AsyncStorage.removeItem(clave)
    : AsyncStorage.multiSet([[CLAVE_DUENO, dueno], [clave, JSON.stringify(valor)]])
  ).catch(() => {});

function poner(marcha: Marcha | null) {
  cambiar({ marcha });
  return guardar(CLAVE, marcha);
}

function ponerHistorial(historial: Caminata[]) {
  cambiar({ historial });
  return guardar(CLAVE_HISTORIAL, historial.length ? historial : null);
}

/** Al cerrar sesión o borrar la cuenta: son de esta persona. */
export async function olvidarCaminatas(): Promise<void> {
  dueno = null;
  ultima = null;
  cambiar(VACIO);
  await pararGps().catch(() => {});
  await AsyncStorage.multiRemove([CLAVE, CLAVE_HISTORIAL, CLAVE_DUENO]).catch(() => {});
}

/** Lee lo guardado. Sin `quien`, el sistema ha despertado la app: vale para quien lo empezó. */
async function cargar(quien: string | null): Promise<void> {
  if (estado.cargada && (quien === null || quien === dueno)) return;
  const [[, m], [, h], [, de]] = await AsyncStorage.multiGet([CLAVE, CLAVE_HISTORIAL, CLAVE_DUENO]);
  if (quien !== null && quien !== de) {
    if (de !== null || m !== null || h !== null) await olvidarCaminatas();
    dueno = quien;
    cambiar({ ...VACIO, cargada: true });
    return;
  }
  // Mientras se leía, ha podido cargarlo la pantalla.
  if (estado.cargada && de === dueno) return;
  dueno = de;
  cambiar({ ...VACIO, marcha: de === null ? null : leerMarcha(m), historial: de === null ? [] : leerCaminatas(h), cargada: true });
}

const encender = () => arrancarGps().catch(() => cambiar({ sinSenal: true }));

async function pausar() {
  if (!estado.marcha) return;
  ultima = null;
  await Promise.all([poner(pausarMarcha(estado.marcha, Date.now())), pararGps().catch(() => {})]);
}

alLeerGps(async (lecturas) => {
  await cargar(null).catch(() => {});
  if (!estado.marcha || estado.marcha.corre === null) return pararGps().catch(() => {});
  if (!lecturas) return cambiar({ sinSenal: true });
  if (Date.now() - estado.marcha.corre > MAX_SEGUIDO_MS) return pausar();
  const antes = estado.marcha;
  let marcha = antes;
  for (const l of lecturas) {
    malas = lecturaImprecisa(l) ? malas + 1 : 0;
    const r = sumarLectura(marcha, ultima, l);
    ultima = r.ultima;
    marcha = r.marcha;
  }
  const imprecisa = malas >= MALAS_PARA_AVISAR;
  if (estado.sinSenal || estado.imprecisa !== imprecisa) cambiar({ sinSenal: false, imprecisa });
  if (marcha !== antes) await poner(marcha);
});

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => void oyentes.delete(f);
};
const leer = () => estado;

export function useMarcha(quien: string) {
  const e = useSyncExternalStore(suscribir, leer, leer);
  useEffect(() => {
    cargar(quien)
      // Tras reiniciar el móvil o recargar la página, el GPS estaba parado.
      .then(() => (estado.marcha && estado.marcha.corre !== null ? encender() : undefined))
      .catch(() => cambiar({ cargada: true }));
  }, [quien]);

  return {
    ...e,
    empezar: (etapa: Parameters<typeof empezarMarcha>[0]) => {
      ultima = null;
      malas = 0;
      cambiar({ sinSenal: false, imprecisa: false });
      void poner(empezarMarcha(etapa, Date.now()));
      void encender();
    },
    pausar: () => void pausar(),
    seguir: () => {
      if (!estado.marcha) return;
      ultima = null;
      cambiar({ sinSenal: false });
      void poner(seguirMarcha(estado.marcha, Date.now()));
      void encender();
    },
    terminar: () => {
      if (!estado.marcha) return;
      const c = terminarMarcha(estado.marcha, Date.now());
      ultima = null;
      void pararGps().catch(() => {});
      void poner(null);
      // Un toque sin haber andado nada no merece quedarse en la lista.
      if (c.km >= 0.1) void ponerHistorial([c, ...estado.historial].slice(0, MAX_CAMINATAS));
    },
    borrarHistorial: () => void ponerHistorial([]),
  };
}
