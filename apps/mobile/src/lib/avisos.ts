import { createContext, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import { sinLeer } from "./chat-remoto";
import { misGrupos } from "./grupos-remoto";
import { respuestasSinVer } from "./quedadas-remoto";
import { supabase } from "./supabase";

/** Cada cuánto se miran las novedades mientras la app está abierta. */
const CADA_MS = 30_000;

const suma = (por: Record<string, number>) => Object.values(por).reduce((a, b) => a + b, 0);

export type Avisos = {
  /** Mensajes sin leer de conexiones y respuestas a quedadas sin ver. */
  chat: number;
  /** Mensajes de grupo sin leer más solicitudes por responder y respuestas a quedadas. */
  grupos: number;
};

/**
 * Números para los avisos de las pestañas, como en cualquier app de mensajes.
 * Solo con servidor y con la app en primer plano; si falla, no molesta.
 */
export function useAvisos(activo: boolean): Avisos {
  const [avisos, setAvisos] = useState<Avisos>({ chat: 0, grupos: 0 });

  useEffect(() => {
    const sb = supabase;
    if (!activo || !sb) return;
    let vivo = true;
    const mirar = () => {
      if (AppState.currentState !== "active") return;
      Promise.all([sinLeer(sb), misGrupos(sb).catch(() => []), respuestasSinVer(sb)])
        .then(([chat, grupos, respuestas]) => {
          if (!vivo) return;
          setAvisos({
            chat: suma(chat) + suma(respuestas.chats),
            grupos: grupos.reduce((a, g) => a + g.sin_leer + g.solicitudes, 0) + suma(respuestas.grupos),
          });
        })
        .catch(() => {});
    };
    mirar();
    const intervalo = setInterval(mirar, CADA_MS);
    const sub = AppState.addEventListener("change", (e) => e === "active" && mirar());
    return () => {
      vivo = false;
      clearInterval(intervalo);
      sub.remove();
    };
  }, [activo]);

  return avisos;
}

/** Los avisos que calcula la barra de pestañas, para usarlos dentro de una pestaña sin repetir peticiones. */
export const AvisosPestanas = createContext<Avisos>({ chat: 0, grupos: 0 });
export const useAvisosPestanas = () => useContext(AvisosPestanas);
