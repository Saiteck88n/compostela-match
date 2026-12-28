/**
 * Dos temas, con las mismas claves:
 *   - «flecha» (por defecto, desde el 4/12/2026): piedra, negro y la flecha
 *     amarilla pintada. `sky` es el color de marca oscuro y `gold` el de acción.
 *   - «clasico»: el azul y amarillo de las señales (el de antes).
 * Para volver al clásico sin tocar código: EXPO_PUBLIC_TEMA=clasico (app) o
 * NEXT_PUBLIC_TEMA=clasico (web) en Vercel, y volver a publicar. El código
 * anterior está además en la etiqueta de git `estilo-clasico`.
 *
 * REGLA DE CONTRASTE (ambos temas): el amarillo es muy claro. Nunca pongas texto
 * ni iconos blancos encima — usa `onGold`. Sobre `sky` sí va el amarillo o el blanco.
 */
export type Tema = "flecha" | "clasico" | "oscuro";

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
const CLASICO = {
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
  /** Amarillo y rojo de relleno, con texto blanco encima. */
  goldFuerte: "#8A6100",
  coralFuerte: "#C6483A",
  /** Lo que va ENCIMA del amarillo. */
  onGold: "#14224D",

  /** Azul señal: etiquetas de sección y estados activos. */
  sky: "#003399",
  /** Relleno de marca (cabeceras, burbujas propias): encima va blanco o amarillo. */
  marca: "#003399",
  /** Texto secundario encima de `marca`. */
  sobreMarca: "#DCE4F7",
  skySoft: "#DCE4F7",
  skyDark: "#002673",

  /** Rojo de "pasar" en el swipe. */
  coral: "#C6483A",
  coralSoft: "#FAE3E0",

  line: "#DCE2EF",

  /** Texto e iconos sobre fondos oscuros (avatares, etiquetas, burbujas propias). */
  blanco: "#FFFFFF",
};

const FLECHA: Paleta = {
  bg: "#EDE9E1",
  card: "#FFFFFF",
  cardSoft: "#E5E0D6",
  text: "#1C1B19",
  textDim: "#55514A",

  /** Amarillo flecha pintada. */
  gold: "#F2C230",
  goldSoft: "#FBEFC2",
  goldDark: "#7A5C00",
  goldFuerte: "#7A5C00",
  coralFuerte: "#B8442F",
  onGold: "#1C1B19",

  /** Negro piedra: cabeceras, etiquetas y estados activos. */
  sky: "#1C1B19",
  marca: "#1C1B19",
  sobreMarca: "#E3DED4",
  skySoft: "#E3DED4",
  skyDark: "#000000",

  coral: "#B8442F",
  coralSoft: "#F6DFD8",

  line: "#D3CDC1",

  blanco: "#FFFFFF",
};

/**
 * Modo oscuro de la app: se elige en el perfil o sigue al móvil.
 * `sky` pasa a claro porque se usa en textos e iconos; los rellenos van en `marca`.
 */
const OSCURO: Paleta = {
  bg: "#141310",
  card: "#211F1B",
  cardSoft: "#2D2A25",
  text: "#F4EFE6",
  textDim: "#B9B1A4",
  gold: "#F2C230",
  goldSoft: "#3A3015",
  goldDark: "#F0CB5E",
  goldFuerte: "#7A5C00",
  coralFuerte: "#B8442F",
  onGold: "#1C1B19",
  sky: "#EDE4D3",
  marca: "#3B372F",
  sobreMarca: "#D8D0C2",
  skySoft: "#332F28",
  skyDark: "#F4EFE6",
  coral: "#F0907C",
  coralSoft: "#45261F",
  line: "#3A362F",
  blanco: "#FFFFFF",
};

export type Paleta = { readonly [K in keyof typeof CLASICO]: string };

export const PALETAS: Record<Tema, Paleta> = { flecha: FLECHA, clasico: CLASICO, oscuro: OSCURO };

/** Lee el tema de la variable de entorno pública de cada app (se sustituye al compilar). */
export function temaDesde(valor: string | undefined): Tema {
  return valor === "clasico" || valor === "oscuro" ? valor : "flecha";
}

/** La app lo pone antes de cargar el núcleo (apps/mobile/src/lib/tema-inicio.ts). */
const oscuroElegido = (globalThis as { __YAGORA_OSCURO__?: boolean }).__YAGORA_OSCURO__ === true;

export const TEMA: Tema = oscuroElegido ? "oscuro" : temaDesde(
  typeof process === "undefined" ? undefined : process.env.EXPO_PUBLIC_TEMA || process.env.NEXT_PUBLIC_TEMA,
);

/** Colores del tema activo. */
export const C: Paleta = PALETAS[TEMA];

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
