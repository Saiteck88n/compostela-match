import { C, tr } from "@compostela/core";
import { Fingerprint } from "lucide-react-native";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Keyboard, Modal, Platform, Text, View } from "react-native";
import { FullWindowOverlay } from "react-native-screens";
import { abrir, identificar, useBloqueo } from "@/lib/bloqueo";
import { confirmar } from "@/lib/dialogos";
import { t } from "@/lib/estilo";
import { usePerfil } from "@/lib/perfil-store";
import { Boton } from "./ui";

/** Pantalla que pide la huella. La pide sola al aparecer y deja reintentar. */
export function PantallaBloqueo() {
  const { cerrarSesion } = usePerfil();
  const [ocupado, setOcupado] = useState(false);
  const [sinProteccion, setSinProteccion] = useState(false);
  const pidiendo = useRef(false);

  async function pedir() {
    if (pidiendo.current) return;
    pidiendo.current = true;
    setOcupado(true);
    const r = await identificar();
    pidiendo.current = false;
    setOcupado(false);
    setSinProteccion(r === "sin-proteccion");
    if (r === "si") abrir();
  }

  useEffect(() => {
    if (AppState.currentState !== "active") return;
    // Un instante después de pintarse: el sistema no enseña la petición a mitad de arranque.
    const reloj = setTimeout(() => void pedir(), 300);
    return () => clearTimeout(reloj);
  }, []);

  function salir() {
    confirmar({
      titulo: tr("Cerrar sesión"),
      texto: tr("Tu perfil y tus conversaciones se quedan guardados. Para volver, entra con tu email."),
      boton: tr("Cerrar sesión"),
      alAceptar: () => cerrarSesion(),
      conBloqueo: true,
    });
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", padding: 24, gap: 16 }}>
      <Fingerprint size={56} color={C.sky} />
      <Text accessibilityRole="header" style={[t.titulo, { textAlign: "center" }]}>
        {tr("Yagora está bloqueada")}
      </Text>
      <Text style={[t.ayuda, { textAlign: "center", maxWidth: 320 }]}>
        {sinProteccion
          ? tr("Este móvil ya no tiene bloqueo de pantalla. Pon uno en los Ajustes o cierra sesión y entra de nuevo con tu email.")
          : tr("Usa la huella, la cara o el PIN de este móvil.")}
      </Text>
      <Boton variante="oro" disabled={ocupado} onPress={() => void pedir()}>
        {tr("Desbloquear")}
      </Boton>
      <Boton variante="texto" onPress={salir}>
        {tr("Cerrar sesión")}
      </Boton>
    </View>
  );
}

/** Por encima de la app y de las ventanas (Modal) abiertas. En iPhone no tapa los diálogos del sistema. */
function Encima({ children }: { children: ReactNode }) {
  if (Platform.OS === "ios") return <FullWindowOverlay>{children}</FullWindowOverlay>;
  return (
    <Modal visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
      {children}
    </Modal>
  );
}

/**
 * Tapa la app en segundo plano y mientras esté bloqueada. Lo de debajo sigue
 * montado: no se pierde lo que se estuviera escribiendo.
 */
export function CortinaBloqueo() {
  const { fase } = useBloqueo();
  const tapar = fase === "tapada" || fase === "cerrada";
  useEffect(() => {
    if (tapar) Keyboard.dismiss();
  }, [tapar]);
  if (!tapar) return null;
  return <Encima>{fase === "cerrada" ? <PantallaBloqueo /> : <View style={{ flex: 1, backgroundColor: C.bg }} />}</Encima>;
}
