import AsyncStorage from "@react-native-async-storage/async-storage";
import { C, tr } from "@compostela/core";
import { Bell } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { activarAvisos, estadoAvisos } from "@/lib/avisos-push";
import { avisar } from "@/lib/dialogos";
import { t } from "@/lib/estilo";
import { alCambiarAvisos, avisosRechazados, recordarAvisos } from "@/lib/ofrecer-avisos";
import { supabase } from "@/lib/supabase";
import { Boton, s } from "./ui";

const CLAVE_IPHONE = "compostela:avisos-iphone-visto";

/** En Chats: botón para encender los avisos mientras estén apagados en este dispositivo. */
export function AvisosApagados() {
  const [ver, setVer] = useState<"activar" | "iphone" | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    const mirar = async () => {
      if (!supabase) return;
      const estado = await estadoAvisos(supabase);
      const cual =
        estado === "inactivos" && !(await avisosRechazados())
          ? "activar"
          : estado === "instalar-primero" && !(await AsyncStorage.getItem(CLAVE_IPHONE))
            ? "iphone"
            : null;
      if (vivo) setVer(cual);
    };
    const mirarSinFallar = () => void mirar().catch(() => {});
    mirarSinFallar();
    const quitar = alCambiarAvisos(mirarSinFallar);
    return () => {
      vivo = false;
      quitar();
    };
  }, []);

  if (!ver || !supabase) return null;
  const sb = supabase;

  async function activar() {
    setOcupado(true);
    try {
      const estado = await activarAvisos(sb);
      if (estado === "activos") await recordarAvisos(true);
      if (estado === "bloqueados") {
        setVer(null);
        avisar(tr("Avisos bloqueados"), tr("Puedes permitirlos en los ajustes del navegador y activarlos luego en Perfil → Avisos."));
      }
    } catch {
      avisar(tr("No se han podido activar los avisos"), tr("Comprueba tu conexión e inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View style={[s.tarjeta, { gap: 10, marginBottom: 16, borderColor: C.gold }]}>
      <Text style={t.cuerpo}>
        {ver === "activar"
          ? tr("Tienes los avisos apagados: no sabrás cuándo te escriben.")
          : tr("En iPhone, los avisos solo funcionan con la app en la pantalla de inicio: toca Compartir y «Añadir a pantalla de inicio», y ábrela desde ahí.")}
      </Text>
      {ver === "activar" ? (
        <>
          <Boton variante="oro" icon={Bell} onPress={activar} disabled={ocupado}>
            {tr("Activar avisos")}
          </Boton>
          <Boton variante="texto" onPress={() => void recordarAvisos(false)} disabled={ocupado}>
            {tr("No quiero avisos")}
          </Boton>
        </>
      ) : (
        <Boton
          variante="suave"
          onPress={() => {
            setVer(null);
            AsyncStorage.setItem(CLAVE_IPHONE, "1").catch(() => {});
          }}
        >
          {tr("Entendido")}
        </Boton>
      )}
    </View>
  );
}
