import {
  MAX_CAMINATAS,
  empezarMarcha,
  leerCaminatas,
  leerMarcha,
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

const guardar = (clave: string, valor: unknown) => {
  (valor === null ? AsyncStorage.removeItem(clave) : AsyncStorage.setItem(clave, JSON.stringify(valor))).catch(() => {});
};

/** Al cerrar sesión o borrar la cuenta: son de esta persona. */
export const olvidarCaminatas = () => AsyncStorage.multiRemove([CLAVE, CLAVE_HISTORIAL]).catch(() => {});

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
  Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 5000 }, (p) =>
    alLeer({ lat: p.coords.latitude, lon: p.coords.longitude, t: p.timestamp, precision: p.coords.accuracy }),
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

export function useMarcha() {
  const [marcha, setMarcha] = useState<Marcha | null>(null);
  const [historial, setHistorial] = useState<Caminata[]>([]);
  const [cargada, setCargada] = useState(false);
  const [sinSenal, setSinSenal] = useState(false);
  const actual = useRef<Marcha | null>(null);

  useEffect(() => {
    let vivo = true;
    AsyncStorage.multiGet([CLAVE, CLAVE_HISTORIAL])
      .then(([[, m], [, h]]) => {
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
  }, []);

  function poner(m: Marcha | null) {
    actual.current = m;
    setMarcha(m);
    guardar(CLAVE, m);
  }
  function ponerHistorial(h: Caminata[]) {
    setHistorial(h);
    guardar(CLAVE_HISTORIAL, h.length ? h : null);
  }

  const corriendo = marcha !== null && marcha.corre !== null;
  useEffect(() => {
    if (!corriendo) return;
    let ultima: Lectura | null = null;
    return vigilar(
      (l) => {
        if (!actual.current) return;
        setSinSenal(false);
        const antes = actual.current;
        const r = sumarLectura(antes, ultima, l);
        ultima = r.ultima;
        if (r.marcha === antes) return;
        actual.current = r.marcha;
        setMarcha(r.marcha);
        guardar(CLAVE, r.marcha);
      },
      () => setSinSenal(true),
    );
  }, [corriendo]);

  return {
    marcha,
    historial,
    cargada,
    sinSenal,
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
