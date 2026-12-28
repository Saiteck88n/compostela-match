import { tr, type MotivoDenuncia } from "@compostela/core";
import { useState } from "react";
import { ErrorDescubrir, bloquear, denunciar, deshacerConexion } from "@/lib/descubrir-remoto";
import { avisar, confirmar } from "@/lib/dialogos";
import { supabase } from "@/lib/supabase";
import { Denunciar } from "./Denunciar";

type Persona = { id: string; usuario: string };

const msg = (e: unknown) => (e instanceof ErrorDescubrir ? e.message : tr("Algo ha fallado. Inténtalo de nuevo."));

/**
 * Deshacer, bloquear y denunciar a una conexión: igual en la lista de chats y
 * dentro de la conversación. `alQuitar`: ya no es tu conexión.
 * `dialogo` hay que pintarlo en la pantalla que lo usa.
 */
export function useAccionesConexion(yo: string, alQuitar: (id: string) => void) {
  const sb = supabase!;
  const [denunciado, setDenunciado] = useState<Persona | null>(null);

  function deshacer(c: Persona) {
    confirmar({
      titulo: tr("Dejar de caminar con {usuario}", { usuario: c.usuario }),
      texto: tr("Dejaréis de ver vuestras fechas. No se lo notificaremos."),
      boton: tr("Deshacer"),
      alAceptar: async () => {
        try {
          await deshacerConexion(sb, yo, c.id);
          alQuitar(c.id);
        } catch (e) {
          avisar(tr("No se ha podido deshacer"), msg(e));
        }
      },
    });
  }

  function bloquearA(c: Persona) {
    confirmar({
      titulo: tr("Bloquear a {usuario}", { usuario: c.usuario }),
      texto: tr("Dejaréis de veros los dos y se deshará cualquier conexión. No se lo notificaremos."),
      boton: tr("Bloquear"),
      alAceptar: async () => {
        try {
          await bloquear(sb, yo, c.id);
          alQuitar(c.id);
        } catch (e) {
          avisar(tr("No se ha podido bloquear"), msg(e));
        }
      },
    });
  }

  async function enviarDenuncia(motivo: MotivoDenuncia, detalle: string, tambienBloquear: boolean) {
    if (!denunciado) return null;
    try {
      await denunciar(sb, yo, denunciado.id, motivo, detalle);
    } catch (e) {
      return msg(e);
    }
    // La denuncia ya está enviada: si falla el bloqueo, no se repite.
    setDenunciado(null);
    try {
      if (tambienBloquear) await bloquear(sb, yo, denunciado.id);
    } catch (e) {
      avisar(tr("No se ha podido bloquear"), msg(e));
      return null;
    }
    avisar(tr("Denuncia enviada"), tr("Gracias. La revisaremos lo antes posible."));
    if (tambienBloquear) alQuitar(denunciado.id);
    return null;
  }

  return {
    deshacer,
    bloquearA,
    denunciarA: setDenunciado,
    dialogo: (
      <Denunciar
        usuario={denunciado?.usuario ?? ""}
        visible={denunciado !== null}
        onCerrar={() => setDenunciado(null)}
        onEnviar={enviarDenuncia}
      />
    ),
  };
}
