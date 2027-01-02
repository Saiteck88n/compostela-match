import { tr } from "@compostela/core";
import { Alert, Platform } from "react-native";
import { sePuedeUsar } from "./bloqueo";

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

/** Pide confirmación antes de hacer algo. */
export function confirmar(opciones: {
  titulo: string;
  texto: string;
  boton: string;
  alAceptar: () => void;
  /** Solo para la pantalla de bloqueo: permite aceptar con la app bloqueada. */
  conBloqueo?: boolean;
  /** No borra nada: el botón no sale en rojo. */
  tranquilo?: boolean;
}) {
  const { titulo, texto, boton, alAceptar, conBloqueo, tranquilo } = opciones;
  if (Platform.OS === "web") {
    if (window.confirm(`${titulo}\n\n${texto}`)) alAceptar();
    return;
  }
  Alert.alert(titulo, texto, [
    { text: tr("Cancelar"), style: "cancel" },
    {
      text: boton,
      style: tranquilo ? "default" : "destructive",
      // En iPhone el diálogo puede seguir encima del bloqueo: sin identificarse no hace nada.
      onPress: () => {
        if (conBloqueo || sePuedeUsar()) alAceptar();
      },
    },
  ]);
}

/** Aviso con un botón para abrir los Ajustes del móvil (solo app nativa). */
export function avisarConAjustes(titulo: string, texto: string, abrirAjustes: () => void) {
  if (Platform.OS === "web") return avisar(titulo, texto);
  Alert.alert(titulo, texto, [
    { text: tr("Cancelar"), style: "cancel" },
    { text: tr("Abrir Ajustes"), onPress: abrirAjustes },
  ]);
}
