import { C, tr } from "@compostela/core";
import { Redirect } from "expo-router";
import { CloudOff } from "lucide-react-native";
import { Text, View } from "react-native";
import { Pantalla } from "@/components/Pantalla";
import { Boton } from "@/components/ui";
import { t } from "@/lib/estilo";
import { usePerfil } from "@/lib/perfil-store";

/**
 * Punto de entrada:
 *   sin sesión (modo servidor) → entrar
 *   sin perfil                 → bienvenida
 *   con perfil                 → la app
 */
export default function Inicio() {
  const { cargando, modo, sesion, perfil, errorCarga, reintentar, cerrarSesion, sinConexion } = usePerfil();
  if (cargando) return null;
  if (modo === "servidor" && !sesion && !sinConexion) return <Redirect href="/entrar" />;

  if (errorCarga) {
    return (
      <Pantalla>
        <View style={{ alignItems: "center", gap: 12, marginTop: 24 }}>
          <CloudOff color={C.sky} />
          <Text style={[t.ayuda, { textAlign: "center", fontSize: 14 }]}>{errorCarga}</Text>
          <Boton onPress={reintentar}>{tr("Reintentar")}</Boton>
          <Boton variante="texto" onPress={cerrarSesion}>
            {tr("Cerrar sesión")}
          </Boton>
        </View>
      </Pantalla>
    );
  }

  return <Redirect href={perfil ? "/hoy" : "/bienvenida"} />;
}
