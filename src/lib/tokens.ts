import type { CSSProperties } from "react";

/** Paleta de la app. Un único sitio donde cambiar los colores. */
export const C = {
  bg: "#EFF4F0",
  card: "#FFFDF8",
  cardSoft: "#F6F1E6",
  text: "#2E3A34",
  textDim: "#748078",
  gold: "#E3A73C",
  goldSoft: "#FBEBCB",
  goldDark: "#8A5A12",
  sky: "#5B8FA8",
  skySoft: "#DDEAEF",
  skyDark: "#2C5A6E",
  coral: "#D97C5F",
  coralSoft: "#F7E3DB",
  line: "#E4DECB",
} as const;

/** Las fuentes se cargan en app/layout.tsx y se exponen como variables CSS. */
export const fontDisplay: CSSProperties = { fontFamily: "var(--font-display)" };
export const fontBody: CSSProperties = { fontFamily: "var(--font-body)" };
