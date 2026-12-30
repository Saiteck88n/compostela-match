import {
  MAX_CAMINATAS,
  empezarMarcha,
  leerCaminatas,
  leerMarcha,
  lecturaImprecisa,
  pausarMarcha,
  pausarSiOlvidada,
  seguirMarcha,
  sumarLectura,
  terminarMarcha,
  type Caminata,
  type Lectura,
  type Marcha,
} from "@compostela/core";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { pintarBurbuja } from "./burbuja";
import { alLeerGps, arrancarGps, pararGps, pedirAvisoFijo } from "./marcha-gps";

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

type EstadoMarcha = {
  marcha: Marcha | null;
  historial: Caminata[];
  cargada: boolean;
  sinSenal: boolean;
  imprecisa: boolean;
  /** Mide, pero sin el aviso fijo: no se dio permiso de notificaciones. */
  sinAviso: boolean;
};
const VACIO: EstadoMarcha = { marcha: null, historial: [], cargada: false, sinSenal: false, imprecisa: false, sinAviso: false };

let estado = VACIO;
let dueno: string | null = null;
let ultima: Lectura | null = null;
let malas = 0;
/** Cambia al borrar: lo que se estuviera leyendo o midiendo deja de valer. */
let generacion = 0;
const oyentes = new Set<() => void>();

function cambiar(c: Partial<EstadoMarcha>) {
  estado = { ...estado, ...c };
  oyentes.forEach((f) => f());
  if ("marcha" in c) pintarBurbuja(estado.marcha, dueno);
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

let deseado = false;
let cola: Promise<void> = Promise.resolve();
/** De uno en uno y siempre hacia lo último que se pidió: arrancar y parar se pueden cruzar. */
function gps(encendido: boolean): Promise<void> {
  deseado = encendido;
  cola = cola.then(async () => {
    try {
      await (deseado ? arrancarGps() : pararGps());
    } catch {
      if (deseado) cambiar({ sinSenal: true });
    }
  });
  return cola;
}

/** Sin sesión que se pueda leer: se deja de medir, pero no se borra nada. */
export const apagarGps = () => {
  pintarBurbuja(null, null);
  return gps(false);
};

/** Al cerrar sesión o borrar la cuenta: son de esta persona. */
export async function olvidarCaminatas(): Promise<void> {
  generacion++;
  dueno = null;
  ultima = null;
  cambiar(VACIO);
  const parado = gps(false);
  await AsyncStorage.multiRemove([CLAVE, CLAVE_HISTORIAL, CLAVE_DUENO]).catch(() => {});
  await parado;
}

/** Lee lo guardado. Sin `quien`, el sistema ha despertado la app: vale para quien lo empezó. */
async function cargar(quien: string | null): Promise<void> {
  if (estado.cargada && (quien === null || quien === dueno)) return;
  const g = generacion;
  const [[, m], [, h], [, de]] = await AsyncStorage.multiGet([CLAVE, CLAVE_HISTORIAL, CLAVE_DUENO]);
  if (quien === null && g !== generacion) return;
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

async function pausar() {
  if (!estado.marcha) return;
  ultima = null;
  await Promise.all([poner(pausarMarcha(estado.marcha, Date.now())), gps(false)]);
}

/** Si se quedó encendida, la pausa. Devuelve si sigue corriendo. */
async function sigueCorriendo(): Promise<boolean> {
  if (!estado.marcha || estado.marcha.corre === null) return false;
  const m = pausarSiOlvidada(estado.marcha, Date.now());
  if (m === estado.marcha) return true;
  ultima = null;
  await Promise.all([poner(m), gps(false)]);
  return false;
}

/** Al abrir la app o volver a ella: el móvil se pudo reiniciar o tener la ubicación apagada. */
async function reanudar() {
  if (await sigueCorriendo()) await gps(true);
}

async function encenderConAviso() {
  cambiar({ sinAviso: !(await pedirAvisoFijo().catch(() => true)) });
  // Mientras se contestaba, ha podido pausar o cerrar sesión.
  await reanudar();
}

alLeerGps(async (lecturas) => {
  await cargar(null).catch(() => {});
  if (!estado.marcha || estado.marcha.corre === null) return gps(false);
  if (!lecturas) return cambiar({ sinSenal: true });
  if (!(await sigueCorriendo()) || !estado.marcha) return;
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
      .then(reanudar)
      .catch(() => cambiar({ cargada: true }));
    const sub = AppState.addEventListener("change", (a) => a === "active" && void reanudar());
    return () => sub.remove();
  }, [quien]);

  return {
    ...e,
    empezar: (etapa: Parameters<typeof empezarMarcha>[0]) => {
      ultima = null;
      malas = 0;
      cambiar({ sinSenal: false, imprecisa: false });
      void poner(empezarMarcha(etapa, Date.now()));
      return encenderConAviso();
    },
    pausar: () => void pausar(),
    seguir: async () => {
      if (!estado.marcha) return;
      ultima = null;
      cambiar({ sinSenal: false });
      void poner(seguirMarcha(estado.marcha, Date.now()));
      return encenderConAviso();
    },
    terminar: () => {
      if (!estado.marcha) return;
      const c = terminarMarcha(estado.marcha, Date.now());
      ultima = null;
      void gps(false);
      void poner(null);
      // Un toque sin haber andado nada no merece quedarse en la lista.
      if (c.km >= 0.1) void ponerHistorial([c, ...estado.historial].slice(0, MAX_CAMINATAS));
    },
    borrarHistorial: () => void ponerHistorial([]),
  };
}
