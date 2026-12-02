import { etapaAlcanzada, puntosDeRuta, type PuntoRuta } from "@compostela/core";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { marcarEtapaHoy } from "./hoy-remoto";
import { supabase } from "./supabase";

/**
 * Sello automático: con la app abierta, si llegas a menos de 1 km del final
 * de una etapa, se marca esa etapa y queda sellada en tu credencial.
 *
 * Privacidad: la posición se usa SOLO en este dispositivo para comparar con
 * los finales de etapa. Al servidor solo llega el número de etapa, igual que
 * al marcarla a mano. Es opcional y se activa por dispositivo.
 *
 * Por ahora solo en la web (el navegador no permite vigilar la ubicación con
 * la app cerrada; en la app nativa llegará con avisos de llegada).
 */
const CLAVE = "compostela:sello-automatico";

export const selloAutomaticoDisponible =
  Platform.OS === "web" && typeof navigator !== "undefined" && "geolocation" in navigator;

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
 * `sellos`: etapas ya selladas (no se repiten). `alSellar`: para avisar y recargar.
 */
export function useSelloAutomatico(
  activo: boolean,
  rutaId: string,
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
    const sb = supabase;
    const puntos = puntosDeRuta(rutaId);
    if (puntos.length === 0) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const p = etapaAlcanzada(puntos, pos.coords.latitude, pos.coords.longitude);
        if (!p || sellosRef.current.includes(p.orden) || intentadas.current.has(p.orden)) return;
        intentadas.current.add(p.orden);
        marcarEtapaHoy(sb, p.orden)
          .then(() => alSellarRef.current(p))
          .catch(() => {
            // Fuera de las fechas del viaje o límite diario: no insistimos.
          });
      },
      () => {},
      { enableHighAccuracy: false, maximumAge: 120000, timeout: 60000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [activo, rutaId]);
}
