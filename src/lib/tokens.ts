import type { CSSProperties } from "react";

/**
 * Paleta de la app, tomada de la señalización del Camino: concha amarilla sobre
 * fondo azul. Los dos anclajes son los colores de la bandera europea, porque la
 * señal nace de la declaración del Camino como Itinerario Cultural Europeo:
 *   azul   #003399  (fondo de las señales y de los mojones)
 *   amarillo #FFCC00 (la concha y la flecha de Elías Valiña)
 *
 * REGLA DE CONTRASTE: el amarillo es muy claro. Nunca pongas texto ni iconos
 * blancos encima — usa `onGold`. Sobre el azul sí va el amarillo o el blanco.
 */
export const C = {
  bg: "#F2F5FB",
  card: "#FFFFFF",
  cardSoft: "#EDF1FA",
  text: "#14224D",
  textDim: "#4E5C85",

  /** Amarillo flecha: acciones principales y realces. */
  gold: "#FFCC00",
  goldSoft: "#FFF3C9",
  /** Amarillo oscurecido, para texto pequeño sobre fondo claro. */
  goldDark: "#8A6100",
  /** Lo que va ENCIMA del amarillo. */
  onGold: "#14224D",

  /** Azul señal: etiquetas de sección y estados activos. */
  sky: "#003399",
  skySoft: "#DCE4F7",
  skyDark: "#002673",

  /** Rojo de "pasar" en el swipe. */
  coral: "#C6483A",
  coralSoft: "#FAE3E0",

  line: "#DCE2EF",
} as const;

/**
 * Colores de avatar. Van aparte de la paleta de marca a propósito: todos son lo
 * bastante oscuros para que la inicial en blanco se lea encima.
 */
export const AVATARES = [
  "#274690",
  "#C4573D",
  "#2F7A6B",
  "#6B4A7A",
  "#A9761A",
] as const;

/** Las fuentes se cargan en app/layout.tsx y se exponen como variables CSS. */
export const fontDisplay: CSSProperties = { fontFamily: "var(--font-display)" };
export const fontBody: CSSProperties = { fontFamily: "var(--font-body)" };
