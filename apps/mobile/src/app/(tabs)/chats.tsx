import { C, tr } from "@compostela/core";
import { router } from "expo-router";
import { MessageCircle, Users } from "lucide-react-native";
import { Text, View } from "react-native";
import { AvisosApagados } from "@/components/AvisosApagados";
import { ConexionesServidor } from "@/components/ConexionesServidor";
import { GruposDemo } from "@/components/GruposDemo";
import { GruposServidor } from "@/components/GruposServidor";
import { AntesDelContenido, Pantalla } from "@/components/Pantalla";
import { Segmentos, useSeccion } from "@/components/Segmentos";
import { Boton, s } from "@/components/ui";
import { useAvisosPestanas } from "@/lib/avisos";
import { t } from "@/lib/estilo";
import { usePerfil } from "@/lib/perfil-store";

const SECCIONES = ["privados", "grupos"] as const;

/** Chats: conversaciones a solas y chats de tus grupos. */
export default function ChatsTab() {
  const { modo } = usePerfil();
  const avisos = useAvisosPestanas();
  const [ver, setVer] = useSeccion(SECCIONES, "privados");
  const servidor = modo === "servidor";
  const selector = (
    <>
      <Segmentos
        valor={ver}
        alCambiar={setVer}
        opciones={[
          { k: "privados", l: tr("Privados"), Icon: MessageCircle, insignia: avisos.chat },
          { k: "grupos", l: tr("Grupos"), Icon: Users, insignia: avisos.grupos },
        ]}
      />
      {servidor && <AvisosApagados />}
    </>
  );
  return (
    <AntesDelContenido.Provider value={selector}>
      {ver === "grupos" ? (
        servidor ? <GruposServidor /> : <GruposDemo />
      ) : servidor ? (
        <ConexionesServidor />
      ) : (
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
          <Text style={[t.ayuda, { textAlign: "center", marginTop: 16 }]}>
            {tr("Consejo: la primera vez, quedad en un sitio público y cuéntale a alguien de confianza con quién caminas.")}
          </Text>
        </Pantalla>
      )}
    </AntesDelContenido.Provider>
  );
}
