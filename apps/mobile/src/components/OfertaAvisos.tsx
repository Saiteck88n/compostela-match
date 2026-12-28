import { C, tr } from "@compostela/core";
import { Bell } from "lucide-react-native";
import { useSegments } from "expo-router";
import { useEffect, useState } from "react";
import { Modal, Text, View } from "react-native";
import { activarAvisos } from "@/lib/avisos-push";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { alOfrecerAvisos, ofrecerAvisos, recordarAvisos, type MotivoOferta } from "@/lib/ofrecer-avisos";
import { usePerfil } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import { Boton, s } from "./ui";

/** Ventana que pide permiso para los avisos: al entrar y tras una acción que espera respuesta. */
export function OfertaAvisos() {
  const [motivo, setMotivo] = useState<MotivoOferta | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => alOfrecerAvisos(setMotivo), []);

  // Al entrar, con el perfil ya hecho y en las pestañas (no en mitad del alta).
  const { perfil, sesion } = usePerfil();
  const enPestanas = useSegments()[0] === "(tabs)";
  const dentro = !!perfil && !!sesion && enPestanas;
  useEffect(() => {
    if (!dentro) return;
    const espera = setTimeout(() => void ofrecerAvisos("inicio"), 1500);
    return () => clearTimeout(espera);
  }, [dentro]);

  if (!motivo || !supabase) return null;
  const sb = supabase;

  const texto =
    motivo === "inicio"
      ? tr("Te avisamos de mensajes en tus chats y grupos, peticiones de grupo, conexiones y actividad en tu etapa, aunque tengas la app cerrada.")
      : motivo === "conexion"
      ? tr("Si esa persona también quiere caminar contigo, te avisamos al momento, aunque tengas la app cerrada.")
      : motivo === "grupo"
        ? tr("Te avisamos en cuanto quien organiza acepte tu petición.")
        : tr("Te avisamos cuando te contesten, aunque tengas la app cerrada.");

  async function activar() {
    setOcupado(true);
    try {
      const estado = await activarAvisos(sb);
      setMotivo(null);
      if (estado === "activos") await recordarAvisos(true);
      if (estado === "bloqueados") {
        avisar(tr("Avisos bloqueados"), tr("Puedes permitirlos en los ajustes del navegador y activarlos luego en Perfil → Avisos."));
      }
    } catch {
      setMotivo(null);
      avisar(tr("No se han podido activar los avisos"), tr("Puedes intentarlo luego en Perfil → Avisos."));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setMotivo(null)}>
      <View style={{ flex: 1, backgroundColor: "rgba(0, 0, 0, 0.5)", justifyContent: "flex-end", padding: 16 }}>
        <View style={[s.tarjeta, { gap: 12, padding: 20, maxWidth: 480, width: "100%", alignSelf: "center" }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.goldSoft, alignItems: "center", justifyContent: "center" }}>
              <Bell size={20} color={C.goldDark} />
            </View>
            <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text, flex: 1 }}>{tr("¿Te avisamos?")}</Text>
          </View>
          <Text style={t.cuerpo}>{texto}</Text>
          <Text style={t.ayuda}>{tr("Nunca mostramos el texto de los mensajes. Puedes cambiarlo en Perfil → Avisos.")}</Text>
          <Boton variante="oro" icon={Bell} onPress={activar} disabled={ocupado}>
            {tr("Activar avisos")}
          </Boton>
          <Boton variante="texto" onPress={() => setMotivo(null)}>
            {tr("Ahora no")}
          </Boton>
        </View>
      </View>
    </Modal>
  );
}
