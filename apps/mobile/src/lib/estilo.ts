import { C } from "@compostela/core";
import type { TextStyle } from "react-native";

/**
 * Familias tipográficas. En React Native el peso va en el nombre de la fuente
 * (no en fontWeight), porque Android no sintetiza pesos de fuentes propias.
 */
export const F = {
  display: "Fraunces_400Regular",
  body: "Nunito_400Regular",
  bold: "Nunito_700Bold",
  heavy: "Nunito_800ExtraBold",
} as const;

export const t = {
  etiqueta: { fontFamily: F.heavy, fontSize: 12, color: C.sky, letterSpacing: 0.5 },
  ayuda: { fontFamily: F.body, fontSize: 12.5, color: C.textDim },
  cuerpo: { fontFamily: F.body, fontSize: 14, color: C.text },
  dim: { fontFamily: F.bold, fontSize: 12, color: C.textDim },
  titulo: { fontFamily: F.display, fontSize: 21, color: C.text },
} satisfies Record<string, TextStyle>;
