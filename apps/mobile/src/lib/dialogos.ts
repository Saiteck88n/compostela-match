import { tr } from "@compostela/core";
import { Alert, Platform } from "react-native";

/**
 * Diálogos que funcionan igual en el móvil y en el navegador. En web,
 * `Alert.alert` de React Native no muestra nada, así que usamos los del
 * propio navegador.
 */

export function avisar(titulo: string, texto: string) {
  if (Platform.OS === "web") {
    window.alert(`${titulo}\n\n${texto}`);
    return;
  }
  Alert.alert(titulo, texto);
}

/** Pide confirmación para una acción destructiva. */
export function confirmar(opciones: {
  titulo: string;
  texto: string;
  boton: string;
  alAceptar: () => void;
}) {
  const { titulo, texto, boton, alAceptar } = opciones;
  if (Platform.OS === "web") {
    if (window.confirm(`${titulo}\n\n${texto}`)) alAceptar();
    return;
  }
  Alert.alert(titulo, texto, [
    { text: tr("Cancelar"), style: "cancel" },
    { text: boton, style: "destructive", onPress: alAceptar },
  ]);
}
