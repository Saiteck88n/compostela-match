import { createContext, useContext, useEffect, useState } from "react";
import { sinLeer } from "./chat-remoto";
import { misGrupos, misInvitacionesGrupo } from "./grupos-remoto";
import { denunciasPorRevisar, soyModerador } from "./moderacion-remoto";
import { respuestasSinVer } from "./quedadas-remoto";
import { supabase } from "./supabase";
import { mantenerAlDia } from "./tiempo-real";

const suma = (por: Record<string, number>) => Object.values(por).reduce((a, b) => a + b, 0);

export type Avisos = {
  /** Mensajes sin leer de conexiones y respuestas a quedadas sin ver. */
  chat: number;
  /** Mensajes de grupo sin leer, solicitudes por responder, invitaciones y respuestas a quedadas. */
  grupos: number;
  /** Denuncias por revisar (solo quien modera). */
  denuncias: number;
};

const NINGUNO: Avisos = { chat: 0, grupos: 0, denuncias: 0 };

/**
 * Números para los avisos de las pestañas, como en cualquier app de mensajes.
 * Solo con servidor y con la app en primer plano; si falla, no molesta.
 */
export function useAvisos(activo: boolean): Avisos {
  const [avisos, setAvisos] = useState<Avisos>(NINGUNO);

  useEffect(() => {
    const sb = supabase;
    if (!activo || !sb) return;
    let vivo = true;
    // Se pregunta una vez si modera; los demás no piden nada más.
    let modera: Promise<boolean> | null = null;
    const mirar = () => {
      modera ??= soyModerador(sb).catch(() => false);
      Promise.all([sinLeer(sb), misGrupos(sb).catch(() => []), respuestasSinVer(sb), misInvitacionesGrupo(sb).catch(() => []), modera.then((si) => (si ? denunciasPorRevisar(sb) : 0)).catch(() => 0)])
        .then(([chat, grupos, respuestas, invitaciones, denuncias]) => {
          if (!vivo) return;
          setAvisos({
            chat: suma(chat) + suma(respuestas.chats),
            grupos: grupos.reduce((a, g) => a + g.sin_leer + g.solicitudes, 0) + invitaciones.length + suma(respuestas.grupos),
            denuncias,
          });
        })
        .catch(() => {});
    };
    const parar = mantenerAlDia(["chat", "grupo", "quedada"], mirar);
    return () => {
      vivo = false;
      parar();
    };
  }, [activo]);

  return avisos;
}

/** Los avisos que calcula la barra de pestañas, para usarlos dentro de una pestaña sin repetir peticiones. */
export const AvisosPestanas = createContext<Avisos>(NINGUNO);
export const useAvisosPestanas = () => useContext(AvisosPestanas);
