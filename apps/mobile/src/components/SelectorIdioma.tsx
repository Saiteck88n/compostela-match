import { IDIOMAS_APP, tr } from "@compostela/core";
import { View } from "react-native";
import { useIdioma } from "@/lib/idioma";
import { Selector } from "./ui";

/**
 * Idioma de la app, para cambiarlo antes de tener perfil (Entrar y
 * Bienvenida). En el perfil está el mismo ajuste con chips.
 */
export function SelectorIdioma() {
  const { idioma, cambiarIdioma } = useIdioma();
  return (
    <View style={{ alignSelf: "center", minWidth: 180, marginBottom: 16 }}>
      <Selector
        titulo={tr("Idioma de la app")}
        valor={idioma}
        opciones={IDIOMAS_APP.map((i) => ({ valor: i.k, etiqueta: i.nombre }))}
        onCambio={cambiarIdioma}
      />
    </View>
  );
}
