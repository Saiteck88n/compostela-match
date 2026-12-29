/**
 * Temas, con las mismas claves:
 *   - «pincelada» (por defecto, desde el 29/12/2026): piedra clara, tinta azul y
 *     la flecha amarilla. El azul de fondo solo va en el logo; el amarillo se
 *     reserva para lo que hay que tocar o mirar.
 *   - «oscuro»: la misma idea, de noche.
 *   - «clasico»: el azul y amarillo de las señales, el del principio.
 * El negro y piedra de antes está en la etiqueta de git `estilo-flecha-negro`.
 *
 * REGLA DE CONTRASTE: el amarillo es claro. Nunca pongas texto ni iconos blancos
 * encima: usa `onGold`. Sobre `marca` va `enMarca` (y `sobreMarca` para lo
 * secundario), que cambian con el tema.
 */
export type Tema = "pincelada" | "clasico" | "oscuro";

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
  /** Relleno de marca suave (burbujas propias, avatares): encima va `enMarca`. */
  marca: "#003399",
  /** Texto principal encima de `marca`. */
  enMarca: "#FFFFFF",
  /** Texto secundario encima de `marca`. */
  sobreMarca: "#DCE4F7",
  /** Borde de la ruta en el mapa (el fondo del mapa es claro en todos los temas). */
  trazoMapa: "#003399",
  skySoft: "#DCE4F7",
  skyDark: "#002673",

  /** Rojo de "pasar" en el swipe. */
  coral: "#C6483A",
  coralSoft: "#FAE3E0",

  line: "#DCE2EF",

  /** Texto e iconos sobre fondos oscuros (avatares, etiquetas, burbujas propias). */
  blanco: "#FFFFFF",
};

const PINCELADA: Paleta = {
  bg: "#F3F0E8",
  card: "#FFFFFF",
  cardSoft: "#E8E3D7",
  text: "#1C2F42",
  textDim: "#4C5A67",

  /** Amarillo de pintura, más cálido que el de las señales. */
  gold: "#F0B92B",
  goldSoft: "#FBEBC0",
  goldDark: "#735000",
  goldFuerte: "#735000",
  coralFuerte: "#A8452F",
  onGold: "#17395A",

  /** Tinta azul: etiquetas, enlaces e iconos. */
  sky: "#1F4A73",
  marca: "#FBEBC0",
  enMarca: "#1C2F42",
  sobreMarca: "#4C5A67",
  trazoMapa: "#1F4A73",
  skySoft: "#E8E3D7",
  skyDark: "#17395A",

  coral: "#A8452F",
  coralSoft: "#F3DFD8",

  line: "#DAD3C4",

  blanco: "#FFFFFF",
};

/** Modo oscuro de la app: se elige en el perfil o sigue al móvil. */
const OSCURO: Paleta = {
  bg: "#12171C",
  card: "#1D242B",
  cardSoft: "#28313A",
  text: "#F1ECE1",
  textDim: "#AFB6BB",
  gold: "#F0B92B",
  goldSoft: "#3B3118",
  goldDark: "#F0C95A",
  goldFuerte: "#735000",
  coralFuerte: "#A8452F",
  onGold: "#17324D",
  sky: "#C3D5E5",
  marca: "#3B3118",
  enMarca: "#F1ECE1",
  sobreMarca: "#C2C4BF",
  trazoMapa: "#1F4A73",
  skySoft: "#28313A",
  skyDark: "#DCE6EF",
  coral: "#F0957F",
  coralSoft: "#43292A",
  line: "#35404A",
  blanco: "#FFFFFF",
};

/** Colores fijos del logo, iguales en todos los temas. */
export const LOGO = { fondo: "#1F4A73", flecha: "#F0B92B" } as const;

export type Paleta = { readonly [K in keyof typeof CLASICO]: string };

export const PALETAS: Record<Tema, Paleta> = { pincelada: PINCELADA, clasico: CLASICO, oscuro: OSCURO };

/** Lee el tema de la variable de entorno pública de cada app (se sustituye al compilar). */
export function temaDesde(valor: string | undefined): Tema {
  return valor === "clasico" || valor === "oscuro" ? valor : "pincelada";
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
