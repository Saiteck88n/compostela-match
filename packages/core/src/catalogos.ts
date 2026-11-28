import type {
  Alojamiento,
  Busca,
  Genero,
  Idioma,
  Madrugar,
  Motivo,
  Noche,
  Parada,
  PerfilUsuario,
  Sociabilidad,
} from "./types";

/**
 * La app permite conocer a desconocidos y quedar con ellos en persona, así que
 * el mínimo son 18 años. No es un detalle cosmético: bajarlo convertiría esto en
 * un problema de protección de menores.
 */
export const EDAD_MINIMA = 18;
export const EDAD_MAXIMA = 99;

export const MAX_DESCRIPCION = 240;

// ---------- Catálogos de opciones ----------

export const GENEROS: { k: Genero; l: string }[] = [
  { k: "mujer", l: "Mujer" },
  { k: "hombre", l: "Hombre" },
  { k: "no-binario", l: "No binario" },
  { k: "sin-decir", l: "Prefiero no decirlo" },
];

export const IDIOMAS: { k: Idioma; l: string }[] = [
  { k: "es", l: "Español" },
  { k: "en", l: "Inglés" },
  { k: "fr", l: "Francés" },
  { k: "de", l: "Alemán" },
  { k: "it", l: "Italiano" },
  { k: "pt", l: "Portugués" },
  { k: "gl", l: "Galego" },
  { k: "eu", l: "Euskara" },
  { k: "ca", l: "Català" },
];

export const MOTIVOS: { k: Motivo; l: string }[] = [
  { k: "espiritual", l: "Espiritual o religioso" },
  { k: "deporte", l: "Por deporte" },
  { k: "desconectar", l: "Desconectar de todo" },
  { k: "cultura", l: "Historia y cultura" },
  { k: "reto", l: "Un reto personal" },
  { k: "social", l: "Conocer gente" },
  { k: "proceso", l: "Estoy pasando página" },
];

export const SOCIABILIDADES: { k: Sociabilidad; l: string; d: string }[] = [
  { k: "charlar", l: "Hablo por los codos", d: "Las etapas se me pasan charlando" },
  { k: "equilibrio", l: "Depende del día", d: "A ratos converso, a ratos callo" },
  { k: "silencio", l: "Prefiero el silencio", d: "Camino a mi bola, sin forzar" },
];

export const MADRUGARES: { k: Madrugar; l: string; d: string }[] = [
  { k: "amanecer", l: "Al amanecer", d: "En marcha antes de que salga el sol" },
  { k: "normal", l: "Sin prisa", d: "Desayuno tranquilo y salgo a media mañana" },
  { k: "tarde", l: "Me cuesta arrancar", d: "Salgo cuando el cuerpo dice" },
];

export const NOCHES: { k: Noche; l: string; d: string }[] = [
  { k: "cama", l: "Ducha, cena y cama", d: "Recuperar para la etapa siguiente" },
  { k: "cana", l: "Una caña en la plaza", d: "Sentarse a ver pasar el pueblo" },
  { k: "explorar", l: "A patear el pueblo", d: "Aprovechar cada rincón del destino" },
];

export const ALOJAMIENTOS: { k: Alojamiento; l: string }[] = [
  { k: "albergue-municipal", l: "Albergue municipal" },
  { k: "albergue-privado", l: "Albergue privado" },
  { k: "hostal", l: "Hostal u hotel" },
  { k: "indiferente", l: "Me da igual" },
];

export const BUSCAS: { k: Busca; l: string; d: string }[] = [
  { k: "personas", l: "Personas", d: "Compañía para caminar, de uno en uno" },
  { k: "grupo", l: "Un grupo", d: "Unirme a gente que ya tiene plan" },
  { k: "ambos", l: "Las dos cosas", d: "Lo que surja por el camino" },
];

export const PARADAS_LABEL: Record<Parada, string> = {
  comer: "Comer",
  beber: "Café / bar",
  fotos: "Miradores",
  historia: "Historia",
};

export const GENERO_LABEL = Object.fromEntries(
  GENEROS.map((g) => [g.k, g.l]),
) as Record<Genero, string>;

export const IDIOMA_LABEL = Object.fromEntries(
  IDIOMAS.map((i) => [i.k, i.l]),
) as Record<Idioma, string>;

export const MOTIVO_LABEL = Object.fromEntries(
  MOTIVOS.map((m) => [m.k, m.l]),
) as Record<Motivo, string>;

/**
 * Perfil de partida del asistente de bienvenida. También sirve de red de
 * seguridad al leer perfiles guardados con una versión anterior de la app: los
 * campos que falten se rellenan con estos valores en lugar de quedar en blanco.
 */
export const PERFIL_VACIO: PerfilUsuario = {
  usuario: "",
  edad: 0,
  fechaNacimiento: "",
  genero: "sin-decir",
  foto: "",
  descripcion: "",
  idiomas: ["es"],
  origen: "",
  modo: "pie",
  ritmo: "moderado",
  dias: 20,
  fechaInicio: "",
  rutaId: "frances",
  etapa: 1,
  alojamiento: "indiferente",
  motivo: "desconectar",
  sociabilidad: "equilibrio",
  madrugar: "normal",
  noche: "cana",
  paradas: [],
  busca: "ambos",
  visible: true,
  confirmarLectura: true,
};

/** Paradas favoritas, en el orden en que se muestran. */
export const PARADAS: Parada[] = ["comer", "beber", "fotos", "historia"];
