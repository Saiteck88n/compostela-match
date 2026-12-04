import { C, idiomaApp, TEMA } from "@compostela/core";
import type { TextStyle } from "react-native";

/**
 * Familias tipográficas. En React Native el peso va en el nombre de la fuente
 * (no en fontWeight), porque Android no sintetiza pesos de fuentes propias.
 */
export const F = {
  /** Titulares: Anton (estilo «flecha») o Space Grotesk (clásico). */
  display: TEMA === "clasico" ? "SpaceGrotesk_700Bold" : "Anton_400Regular",
  /** Frases con carácter (subtítulos, citas): serif en «flecha». */
  serif: TEMA === "clasico" ? "SpaceGrotesk_700Bold" : "InstrumentSerif_400Regular",
  body: "Inter_400Regular",
  bold: "Inter_600SemiBold",
  heavy: "Inter_700Bold",
} as const;

/** En chino, coreano y japonés el espaciado entre letras separa los caracteres. */
export function espaciado(n: number): number {
  return ["zh", "ko", "ja"].includes(idiomaApp()) ? 0 : n;
}

export const t = {
  get etiqueta(): TextStyle {
    return { fontFamily: F.heavy, fontSize: 12, color: C.sky, letterSpacing: espaciado(0.5) };
  },
  ayuda: { fontFamily: F.body, fontSize: 13, color: C.textDim },
  cuerpo: { fontFamily: F.body, fontSize: 14, color: C.text },
  dim: { fontFamily: F.bold, fontSize: 12, color: C.textDim },
  titulo: { fontFamily: F.display, fontSize: 21, color: C.text },
} satisfies Record<string, TextStyle>;
