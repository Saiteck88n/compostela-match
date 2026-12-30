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
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

/**
 * Etapa en marcha. La posición se usa solo aquí, con la app abierta, y no se
 * guarda ni se envía. En el móvil quedan kilómetros y tiempos (sin coordenadas).
 */
const CLAVE = "yagora:marcha";
const CLAVE_HISTORIAL = "yagora:caminatas";

/** Se guarda con el nombre de quien es: otra persona en el mismo móvil no debe verlo. */
const CLAVE_DUENO = "yagora:caminatas-de";

const guardar = (dueno: string, clave: string, valor: unknown) => {
  (valor === null
    ? AsyncStorage.removeItem(clave)
    : AsyncStorage.multiSet([[CLAVE_DUENO, dueno], [clave, JSON.stringify(valor)]])
  ).catch(() => {});
};

/** Al cerrar sesión o borrar la cuenta: son de esta persona. */
export const olvidarCaminatas = () => AsyncStorage.multiRemove([CLAVE, CLAVE_HISTORIAL, CLAVE_DUENO]).catch(() => {});

/** Avisa de cada lectura del GPS hasta que se llama a lo que devuelve. */
function vigilar(alLeer: (l: Lectura) => void, alFallar: () => void): () => void {
  if (Platform.OS === "web") {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      alFallar();
      return () => {};
    }
    const id = navigator.geolocation.watchPosition(
      (p) => alLeer({ lat: p.coords.latitude, lon: p.coords.longitude, t: p.timestamp, precision: p.coords.accuracy }),
      alFallar,
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 60000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }
  let vivo = true;
  let sub: Location.LocationSubscription | null = null;
  Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 5000 },
    (p) => alLeer({ lat: p.coords.latitude, lon: p.coords.longitude, t: p.timestamp, precision: p.coords.accuracy }),
    () => vivo && alFallar(),
  )
    .then((x) => {
      if (vivo) sub = x;
      else x.remove();
    })
    .catch(() => vivo && alFallar());
  return () => {
    vivo = false;
    sub?.remove();
  };
}

/** Lecturas malas seguidas antes de avisar: alguna suelta es normal. */
const MALAS_PARA_AVISAR = 3;

/**
 * El GPS se vigila mientras el reloj corre, también en las otras pestañas de la
 * app: se para al pausar, al terminar y al cerrar sesión.
 */
export function useMarcha(dueno: string) {
  const [marcha, setMarcha] = useState<Marcha | null>(null);
  const [historial, setHistorial] = useState<Caminata[]>([]);
  const [cargada, setCargada] = useState(false);
  const [sinSenal, setSinSenal] = useState(false);
  const [imprecisa, setImprecisa] = useState(false);
  const actual = useRef<Marcha | null>(null);

  useEffect(() => {
    let vivo = true;
    AsyncStorage.multiGet([CLAVE, CLAVE_HISTORIAL, CLAVE_DUENO])
      .then(async ([[, m], [, h], [, de]]) => {
        if (de !== dueno) {
          if (de !== null || m !== null || h !== null) await olvidarCaminatas();
          m = h = null;
        }
        if (!vivo) return;
        actual.current = leerMarcha(m);
        setMarcha(actual.current);
        setHistorial(leerCaminatas(h));
      })
      .catch(() => {})
      .finally(() => vivo && setCargada(true));
    return () => {
      vivo = false;
    };
  }, [dueno]);

  function poner(m: Marcha | null) {
    actual.current = m;
    setMarcha(m);
    guardar(dueno, CLAVE, m);
  }
  function ponerHistorial(h: Caminata[]) {
    setHistorial(h);
    guardar(dueno, CLAVE_HISTORIAL, h.length ? h : null);
  }

  const corriendo = marcha !== null && marcha.corre !== null;
  useEffect(() => {
    if (!corriendo) return;
    let ultima: Lectura | null = null;
    let malas = 0;
    return vigilar(
      (l) => {
        if (!actual.current) return;
        setSinSenal(false);
        malas = lecturaImprecisa(l) ? malas + 1 : 0;
        setImprecisa(malas >= MALAS_PARA_AVISAR);
        const antes = actual.current;
        const r = sumarLectura(antes, ultima, l);
        ultima = r.ultima;
        if (r.marcha === antes) return;
        actual.current = r.marcha;
        setMarcha(r.marcha);
        guardar(dueno, CLAVE, r.marcha);
      },
      () => setSinSenal(true),
    );
  }, [corriendo, dueno]);

  return {
    marcha,
    historial,
    cargada,
    sinSenal,
    imprecisa,
    empezar: (e: Parameters<typeof empezarMarcha>[0]) => {
      setSinSenal(false);
      poner(empezarMarcha(e, Date.now()));
    },
    pausar: () => actual.current && poner(pausarMarcha(actual.current, Date.now())),
    seguir: () => actual.current && poner(seguirMarcha(actual.current, Date.now())),
    terminar: () => {
      if (!actual.current) return;
      const c = terminarMarcha(actual.current, Date.now());
      poner(null);
      // Un toque sin haber andado nada no merece quedarse en la lista.
      if (c.km >= 0.1) ponerHistorial([c, ...historial].slice(0, MAX_CAMINATAS));
    },
    borrarHistorial: () => ponerHistorial([]),
  };
}
