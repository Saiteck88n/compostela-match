import { formatFecha, tr, type MiGrupo } from "@compostela/core";
import { Link2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Platform, Share, Text, View } from "react-native";
import { avisar, confirmar } from "@/lib/dialogos";
import { t } from "@/lib/estilo";
import {
  ErrorGrupo,
  anularInvitacionGrupo,
  crearInvitacionGrupo,
  enlaceInvitacion,
  invitacionActiva,
} from "@/lib/grupos-remoto";
import { supabase } from "@/lib/supabase";
import { Boton } from "./ui";

/**
 * Quien organiza: «Invitar con enlace» para familia y amigos. Quien lo abre
 * entra directamente, sin pedir plaza. Caduca en 7 días; cada enlace nuevo
 * anula el anterior y se puede anular en cualquier momento.
 */
export function InvitarGrupo({ g }: { g: MiGrupo }) {
  const sb = supabase!;
  const [hasta, setHasta] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    invitacionActiva(sb, g.id)
      .then((h) => vivo && setHasta(h))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sb, g.id]);

  if (g.ocupadas >= g.plazas) return null;

  async function invitar() {
    setOcupado(true);
    try {
      const enlace = enlaceInvitacion(await crearInvitacionGrupo(sb, g.id));
      setHasta(await invitacionActiva(sb, g.id));
      const texto = tr("Únete a mi grupo «{grupo}» para el Camino en Compostela Match:", { grupo: g.nombre });
      if (Platform.OS === "web") {
        const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
        if (nav.share) {
          await nav.share({ title: g.nombre, text: texto, url: enlace }).catch(() => {});
          return;
        }
        await navigator.clipboard.writeText(`${texto} ${enlace}`);
        avisar(tr("Enlace copiado"), tr("Pégalo en WhatsApp o donde quieras."));
        return;
      }
      await Share.share({ message: `${texto} ${enlace}` }).catch(() => {});
    } catch (e) {
      avisar(tr("No se ha podido"), e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  function anular() {
    confirmar({
      titulo: tr("¿Anular el enlace?"),
      texto: tr("Quien lo tenga ya no podrá entrar con él. Quien ya entró sigue en el grupo."),
      boton: tr("Anular"),
      alAceptar: async () => {
        try {
          await anularInvitacionGrupo(sb, g.id);
          setHasta(null);
        } catch (e) {
          avisar(tr("No se ha podido"), e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."));
        }
      },
    });
  }

  return (
    <View style={{ gap: 4 }}>
      <Boton variante="suave" icon={Link2} onPress={invitar} disabled={ocupado}>
        {tr("Invitar con enlace")}
      </Boton>
      <Text style={[t.ayuda, { fontSize: 12 }]}>
        {hasta
          ? tr("Hay un enlace activo hasta el {fecha}. Crear otro anula el anterior.", { fecha: formatFecha(hasta.slice(0, 10)) })
          : tr("Para familia y amigos: quien abra el enlace entra sin pedir plaza. Caduca en 7 días.")}
      </Text>
      {hasta && (
        <Boton variante="texto" onPress={anular}>
          {tr("Anular el enlace")}
        </Boton>
      )}
    </View>
  );
}
