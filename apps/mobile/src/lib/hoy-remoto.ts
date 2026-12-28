import { crearEtapaHoy, hoyISO, tr, trServidor } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { avisar } from "./avisos-push";
import { copiaSiSinRed, guardarCopia } from "./sin-conexion";
import { supabase } from "./supabase";

/** «Hoy estoy en…»: la etapa en la que estás hoy (nunca GPS). */

export class ErrorHoy extends Error {}

/**
 * Mi etapa de hoy, o null si no la he marcado hoy (el día lo decide el servidor).
 * `undefined` si no se ha podido saber.
 */
async function miEtapaHoy(sb: SupabaseClient): Promise<number | null | undefined> {
  const { data, error } = await sb.rpc("mi_etapa_hoy");
  // Sin red: la última que se vio (modo sin conexión), solo si es de hoy.
  if (error) {
    const c = copiaSiSinRed<{ dia: string; etapa: number | null }>("etapa-hoy", error);
    return c && c.dia === hoyISO() ? c.etapa : undefined;
  }
  const etapa = typeof data === "number" ? data : null;
  guardarCopia("etapa-hoy", { dia: hoyISO(), etapa });
  return etapa;
}

async function marcarEtapaHoy(sb: SupabaseClient, etapa: number | null) {
  const { error } = await sb.rpc("marcar_etapa_hoy", { p_etapa: etapa });
  if (error) {
    if (error.code === "P0001" && error.message) throw new ErrorHoy(trServidor(error.message));
    throw new ErrorHoy(tr("No se ha podido guardar tu etapa. Inténtalo de nuevo."));
  }
  guardarCopia("etapa-hoy", { dia: hoyISO(), etapa });
  // Aviso de actividad (sin nombre) a quien camina hoy la misma etapa.
  if (etapa !== null) avisar(sb, { tipo: "etapa" });
}

const etapaHoy = crearEtapaHoy({
  leer: async () => (supabase ? miEtapaHoy(supabase) : null),
  guardar: async (etapa) => {
    if (supabase) await marcarEtapaHoy(supabase, etapa);
  },
  hoy: hoyISO,
});

/** Cambia (o quita, con null) la etapa de hoy en todas las pantallas a la vez. */
export const cambiarEtapaHoy = etapaHoy.cambiar;

/** El servidor ya la ha quitado: que ninguna pantalla enseñe la de antes. */
export function etapaHoyQuitada() {
  guardarCopia("etapa-hoy", { dia: hoyISO(), etapa: null });
  etapaHoy.quitada();
}

/** Con mala cobertura no se espera más: se enseña la etapa que te tocaría. */
const ESPERA_ETAPA_MS = 4_000;

/** La etapa de hoy, la misma en todas las pantallas. Se repasa al volver a la pantalla o a la app. */
export function useEtapaHoy(uid: string | undefined, rutaId: string) {
  const { etapa, guardadas } = useSyncExternalStore(etapaHoy.suscribir, etapaHoy.ver, etapaHoy.ver);
  useFocusEffect(
    useCallback(() => {
      if (!supabase || !uid) return;
      const repasar = () => void etapaHoy.repasar(uid, rutaId);
      repasar();
      const sub = AppState.addEventListener("change", (e) => e === "active" && repasar());
      return () => sub.remove();
    }, [uid, rutaId]),
  );
  const [impaciente, setImpaciente] = useState(false);
  useEffect(() => {
    const espera = setTimeout(() => setImpaciente(true), ESPERA_ETAPA_MS);
    return () => clearTimeout(espera);
  }, []);
  return { etapa: etapa ?? null, buscando: !!supabase && !!uid && etapa === undefined && !impaciente, guardadas };
}

/**
 * Cuántos peregrinos hay hoy en cada etapa de mi ruta (sin contarme). El
 * servidor solo da etapas con 3 o más personas y por tramos (3, 4, 5, 10…, 50).
 */
export async function peregrinosHoyPorEtapa(sb: SupabaseClient): Promise<Map<number, number>> {
  const { data, error } = await sb.rpc("peregrinos_hoy_por_etapa");
  if (error || !Array.isArray(data)) return new Map();
  return new Map((data as { etapa: number; cuantos: number }[]).map((f) => [Number(f.etapa), Number(f.cuantos)]));
}
