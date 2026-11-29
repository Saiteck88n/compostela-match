import { C, tr } from "@compostela/core";
import { router } from "expo-router";
import { MessageCircle } from "lucide-react-native";
import { Text, View } from "react-native";
import { ConexionesServidor } from "@/components/ConexionesServidor";
import { Pantalla } from "@/components/Pantalla";
import { Boton, s } from "@/components/ui";
import { t } from "@/lib/estilo";
import { usePerfil } from "@/lib/perfil-store";

/** Chats con tus conexiones (necesita cuenta; en modo local se explica). */
export default function ChatsTab() {
  const { modo } = usePerfil();
  if (modo === "servidor") return <ConexionesServidor />;
  return (
    <Pantalla>
      <View style={[s.tarjeta, { alignItems: "center", gap: 10, borderStyle: "dashed" }]}>
        <MessageCircle color={C.sky} />
        <Text style={[t.cuerpo, { textAlign: "center" }]}>{tr("Los chats necesitan una cuenta.")}</Text>
        <Text style={[t.ayuda, { textAlign: "center" }]}>
          {tr("En esta versión de prueba no hay otras personas reales con quien hablar.")}
        </Text>
        <Boton variante="suave" onPress={() => router.navigate("/descubre")}>
          {tr("Ir a Descubre")}
        </Boton>
      </View>
    </Pantalla>
  );
}
