import { C, IDIOMAS_APP, tr } from "@compostela/core";
import { Globe } from "lucide-react-native";
import { Text, View } from "react-native";
import { F } from "@/lib/estilo";
import { useIdioma } from "@/lib/idioma";
import { Selector } from "./ui";

/**
 * Idioma de la app, para cambiarlo antes de tener perfil (Entrar y
 * Bienvenida). El rótulo «Idioma · Language» no se traduce a propósito: así
 * lo reconoce quien haya acabado por error en un idioma que no lee.
 */
export function SelectorIdioma() {
  const { idioma, cambiarIdioma } = useIdioma();
  return (
    <View style={{ alignSelf: "center", minWidth: 200, marginBottom: 16, gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
        <Globe size={14} color={C.sky} />
        <Text style={{ fontFamily: F.heavy, fontSize: 12, color: C.sky }}>Idioma · Language</Text>
      </View>
      <Selector
        titulo={tr("Idioma de la app")}
        valor={idioma}
        opciones={IDIOMAS_APP.map((i) => ({ valor: i.k, etiqueta: i.nombre }))}
        onCambio={cambiarIdioma}
      />
    </View>
  );
}
