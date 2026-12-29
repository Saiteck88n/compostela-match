import type { CSSProperties } from "react";

/** Colores compartidos con el móvil: viven en @compostela/core. */
export { AVATARES, C } from "@compostela/core";

/** Las fuentes se cargan en app/layout.tsx y se exponen como variables CSS. */
export const fontDisplay: CSSProperties = { fontFamily: "var(--font-display)" };
export const fontBody: CSSProperties = { fontFamily: "var(--font-body)" };
/** Frases con carácter: Instrument Serif en «pincelada», Fraunces en «clasico». */
export const fontEditorial: CSSProperties = { fontFamily: "var(--font-editorial)" };
