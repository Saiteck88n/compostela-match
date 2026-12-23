import { EVENTO_TOQUE, agrupar, canalDe, leerToque, type Toque } from "@compostela/core";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { supabase } from "./supabase";

/**
 * Tiempo real: una sola conexión por persona, abierta solo con la app a la
 * vista. Por ella llegan «toques» sin contenido; cada pantalla vuelve a pedir
 * lo suyo por las funciones de siempre. Si la conexión falla, las pantallas
 * siguen mirando cada 30 segundos.
 */

/** Red de seguridad: por si un toque se pierde o no hay conexión. */
const RESERVA_MS = 30_000;
/** Los toques muy seguidos se juntan en una sola petición. */
const JUNTAR_MS = 400;

const oyentes = new Set<(que: Toque | null) => void>();
/** `null` significa «mira todo»: al conectar puede haber cosas perdidas. */
const repartir = (que: Toque | null) => oyentes.forEach((f) => f(que));

export const aLaVista = () =>
  Platform.OS === "web" ? document.visibilityState === "visible" : AppState.currentState === "active";

async function conectar(sb: SupabaseClient, uid: string, alCerrarse: () => void): Promise<RealtimeChannel> {
  // Sin esto, el canal privado podría pedirse antes de tener la sesión.
  await sb.realtime.setAuth();
  return sb
    .channel(canalDe(uid), { config: { private: true } })
    .on("broadcast", { event: EVENTO_TOQUE }, ({ payload }) => {
      const que = leerToque(payload);
      if (que) repartir(que);
    })
    .subscribe((estado) => {
      // Los errores de red los reintenta la librería; un cierre del servidor, no.
      if (estado === "SUBSCRIBED") repartir(null);
      else if (estado === "CLOSED") alCerrarse();
    });
}

/**
 * Abrir y cerrar van de uno en uno, también entre sesiones: abrir mientras se
 * está cerrando devolvería el canal viejo.
 */
let turno: Promise<unknown> = Promise.resolve();

/** Mantiene la conexión de quien ha iniciado sesión. Se usa una vez, en la raíz. */
export function useTiempoReal(uid: string | undefined) {
  useEffect(() => {
    const sb = supabase;
    if (!sb || !uid) return;
    let vivo = true;
    let canal: RealtimeChannel | null = null;
    let reintento: ReturnType<typeof setTimeout> | undefined;
    const reintentar = () => {
      clearTimeout(reintento);
      if (vivo) reintento = setTimeout(ajustar, RESERVA_MS);
    };
    const ajustar = () => {
      turno = turno
        .then(async () => {
          const abrir = vivo && aLaVista();
          if (abrir && !canal) {
            const nuevo = await conectar(sb, uid, () => {
              if (canal !== nuevo) return; // Lo hemos cerrado nosotros.
              canal = null;
              reintentar();
            });
            canal = nuevo;
          } else if (!abrir && canal) {
            const viejo = canal;
            canal = null;
            await sb.removeChannel(viejo);
          }
        })
        .catch(reintentar);
    };
    ajustar();
    const sub = AppState.addEventListener("change", ajustar);
    return () => {
      vivo = false;
      clearTimeout(reintento);
      sub.remove();
      ajustar();
    };
  }, [uid]);
}

/**
 * Llama a `cargar` al empezar, con cada toque que interese, al volver a la app
 * y, por si acaso, cada 30 segundos. Con la app oculta no pide nada. Devuelve
 * cómo parar. No es un hook: vale dentro de useEffect y de useFocusEffect.
 */
export function mantenerAlDia(que: readonly Toque[], cargar: () => void): () => void {
  const { pedir, cancelar } = agrupar(cargar, JUNTAR_MS);
  const siSeVe = () => {
    if (aLaVista()) pedir();
  };
  const oyente = (toque: Toque | null) => {
    if (toque === null || que.includes(toque)) siSeVe();
  };
  oyentes.add(oyente);
  pedir();
  const intervalo = setInterval(siSeVe, RESERVA_MS);
  const sub = AppState.addEventListener("change", siSeVe);
  return () => {
    oyentes.delete(oyente);
    cancelar();
    clearInterval(intervalo);
    sub.remove();
  };
}
