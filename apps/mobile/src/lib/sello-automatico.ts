import { etapaAlcanzada, puntosDeRuta, puntosDesde, type PuntoRuta } from "@compostela/core";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { cambiarEtapaHoy } from "./hoy-remoto";
import { supabase } from "./supabase";

/**
 * Sello automático: con la app abierta, si llegas a menos de 1 km del final
 * de una etapa, se marca esa etapa y queda sellada en tu credencial.
 *
 * Privacidad: la posición se usa SOLO en este dispositivo para comparar con
 * los finales de etapa. Al servidor solo llega el número de etapa, igual que
 * al marcarla a mano. Es opcional y se activa por dispositivo.
 *
 * En la web usa la ubicación del navegador; en la app nativa, expo-location
 * con la app abierta (nunca en segundo plano).
 */
const CLAVE = "compostela:sello-automatico";

const esWeb = Platform.OS === "web";

export const selloAutomaticoDisponible = esWeb
  ? typeof navigator !== "undefined" && "geolocation" in navigator
  : true;

export function useSelloAutomaticoActivo(): [boolean, (v: boolean) => void] {
  const [activo, setActivo] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(CLAVE)
      .then((v) => setActivo(v === "1"))
      .catch(() => {});
  }, []);
  function cambiar(v: boolean) {
    setActivo(v);
    AsyncStorage.setItem(CLAVE, v ? "1" : "0").catch(() => {});
  }
  return [activo, cambiar];
}

/** Pide el permiso de ubicación (con el gesto del usuario). Devuelve si se concedió. */
export function pedirPermisoUbicacion(): Promise<boolean> {
  if (!esWeb) {
    return Location.requestForegroundPermissionsAsync()
      .then((r) => r.granted)
      .catch(() => false);
  }
  return new Promise((resolver) => {
    if (!selloAutomaticoDisponible) return resolver(false);
    navigator.geolocation.getCurrentPosition(
      () => resolver(true),
      () => resolver(false),
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 },
    );
  });
}

/**
 * Mientras `activo`, vigila la posición y sella la etapa a la que llegas.
 * `desde`: tu etapa de salida; las de antes no se sellan.
 * `sellos`: etapas ya selladas (no se repiten). `alSellar`: para avisar y recargar.
 */
export function useSelloAutomatico(
  activo: boolean,
  rutaId: string,
  desde: number,
  sellos: number[],
  alSellar: (p: PuntoRuta) => void,
) {
  const intentadas = useRef(new Set<number>());
  const sellosRef = useRef(sellos);
  const alSellarRef = useRef(alSellar);
  useEffect(() => {
    sellosRef.current = sellos;
    alSellarRef.current = alSellar;
  });

  useEffect(() => {
    if (!activo || !selloAutomaticoDisponible || !supabase) return;
    const puntos = puntosDesde(puntosDeRuta(rutaId), desde);
    if (puntos.length === 0) return;
    function posicion(lat: number, lon: number) {
      const p = etapaAlcanzada(puntos, lat, lon);
      if (!p || p.orden < desde || sellosRef.current.includes(p.orden) || intentadas.current.has(p.orden)) return;
      intentadas.current.add(p.orden);
      cambiarEtapaHoy(p.orden)
        .then(() => alSellarRef.current(p))
        .catch(() => {
          // Fuera de las fechas del viaje o límite diario: no insistimos.
        });
    }

    if (!esWeb) {
      // Solo con la app abierta y sin pedir permiso aquí: si no está concedido, no hace nada.
      let vivo = true;
      let sub: Location.LocationSubscription | null = null;
      Location.getForegroundPermissionsAsync()
        .then((r) => {
          if (!vivo || !r.granted) return null;
          return Location.watchPositionAsync(
            { accuracy: Location.Accuracy.Balanced, distanceInterval: 200, timeInterval: 120000 },
            (pos) => posicion(pos.coords.latitude, pos.coords.longitude),
          );
        })
        .then((s) => {
          if (!s) return;
          if (vivo) sub = s;
          else s.remove();
        })
        .catch(() => {});
      return () => {
        vivo = false;
        sub?.remove();
      };
    }

    const id = navigator.geolocation.watchPosition(
      (pos) => posicion(pos.coords.latitude, pos.coords.longitude),
      () => {},
      { enableHighAccuracy: false, maximumAge: 120000, timeout: 60000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [activo, rutaId, desde]);
}
