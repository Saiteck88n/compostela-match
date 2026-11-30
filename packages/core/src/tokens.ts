/**
 * Paleta de la app, tomada de la señalización del Camino: concha amarilla sobre
 * fondo azul. Los dos anclajes son los colores de la bandera europea, porque la
 * señal nace de la declaración del Camino como Itinerario Cultural Europeo:
 *   azul   #003399  (fondo de las señales y de los mojones)
 *   amarillo #FFCC00 (la concha y la flecha de Elías Valiña)
 *
 * REGLA DE CONTRASTE: el amarillo es muy claro. Nunca pongas texto ni iconos
 * blancos encima — usa `onGold`. Sobre el azul sí va el amarillo o el blanco.
 *
 * Vive en el núcleo para que web y móvil compartan exactamente los mismos colores.
 */
export const C = {
  bg: "#F6F7F4",
  card: "#FFFFFF",
  cardSoft: "#F0F3EF",
  text: "#111A16",
  textDim: "#55605B",

  /** Amarillo flecha: acciones principales y realces. */
  gold: "#F5C400",
  goldSoft: "#FFF4C2",
  /** Amarillo oscurecido, para texto pequeño sobre fondo claro. */
  goldDark: "#7A5C00",
  /** Lo que va ENCIMA del amarillo. */
  onGold: "#111A16",

  /** Verde bosque (propuesta «Flecha amarilla»): etiquetas de sección y
   *  estados activos. El nombre «sky» se mantiene por compatibilidad. */
  sky: "#0F3D2E",
  skySoft: "#E3EDE8",
  skyDark: "#0A2A20",

  /** Rojo de "pasar" en el swipe. */
  coral: "#C6483A",
  coralSoft: "#FAE3E0",

  line: "#E1E5E0",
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
