import type { Lectura } from "@compostela/core";

/**
 * En el navegador (también en iPhone) no se puede medir en segundo plano: se
 * intenta que la pantalla no se apague mientras caminas.
 */
export type OyenteGps = (lecturas: Lectura[] | null) => Promise<void>;
let oyente: OyenteGps | null = null;
export const alLeerGps = (f: OyenteGps) => {
  oyente = f;
};

let vigia: number | null = null;
let pantalla: { release: () => Promise<void> } | null = null;

async function mantenerPantalla() {
  if (vigia === null || document.visibilityState !== "visible") return;
  try {
    const nueva = await navigator.wakeLock.request("screen");
    // Se ha podido parar mientras el navegador contestaba.
    if (vigia === null) return void nueva.release();
    pantalla = nueva;
  } catch {
    /* sin batería o navegador antiguo: se mide igual */
  }
}

export const pedirAvisoFijo = async () => true;

export async function arrancarGps(): Promise<void> {
  if (vigia !== null) return;
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) throw new Error("sin GPS");
  vigia = navigator.geolocation.watchPosition(
    (p) =>
      void oyente?.([{ lat: p.coords.latitude, lon: p.coords.longitude, t: p.timestamp, precision: p.coords.accuracy }]),
    () => void oyente?.(null),
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 60000 },
  );
  // El navegador la suelta al cambiar de pestaña: se vuelve a pedir al volver.
  document.addEventListener("visibilitychange", mantenerPantalla);
  await mantenerPantalla();
}

export async function pararGps(): Promise<void> {
  if (vigia === null) return;
  navigator.geolocation.clearWatch(vigia);
  vigia = null;
  document.removeEventListener("visibilitychange", mantenerPantalla);
  await pantalla?.release().catch(() => {});
  pantalla = null;
}
