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
import { tr } from "./i18n";

/**
 * La app permite conocer a desconocidos y quedar con ellos en persona, así que
 * el mínimo son 18 años. No es un detalle cosmético: bajarlo convertiría esto en
 * un problema de protección de menores.
 */
export const EDAD_MINIMA = 18;
export const EDAD_MAXIMA = 99;

export const MAX_DESCRIPCION = 240;

/**
 * Registro de etiquetas que se traducen al leerlas (getters): siempre en el
 * idioma actual de la app.
 */
export function registro<K extends string>(claves: readonly K[], etiqueta: (k: K) => string): Record<K, string> {
  const o = {} as Record<K, string>;
  for (const k of claves) Object.defineProperty(o, k, { get: () => etiqueta(k), enumerable: true });
  return o;
}

// ---------- Catálogos de opciones ----------

export const GENEROS: { k: Genero; l: string }[] = [
  { k: "mujer", get l() { return tr("Mujer"); } },
  { k: "hombre", get l() { return tr("Hombre"); } },
  { k: "no-binario", get l() { return tr("No binario"); } },
  { k: "sin-decir", get l() { return tr("Prefiero no decirlo"); } },
];

export const IDIOMAS: { k: Idioma; l: string }[] = [
  { k: "es", get l() { return tr("Español"); } },
  { k: "en", get l() { return tr("Inglés"); } },
  { k: "fr", get l() { return tr("Francés"); } },
  { k: "de", get l() { return tr("Alemán"); } },
  { k: "it", get l() { return tr("Italiano"); } },
  { k: "pt", get l() { return tr("Portugués"); } },
  { k: "gl", get l() { return tr("Galego"); } },
  { k: "eu", get l() { return tr("Euskara"); } },
  { k: "ca", get l() { return tr("Català"); } },
  { k: "nl", get l() { return tr("Neerlandés"); } },
  { k: "pl", get l() { return tr("Polaco"); } },
  { k: "zh", get l() { return tr("Chino"); } },
  { k: "ko", get l() { return tr("Coreano"); } },
  { k: "ja", get l() { return tr("Japonés"); } },
];

export const MOTIVOS: { k: Motivo; l: string }[] = [
  { k: "espiritual", get l() { return tr("Espiritual o religioso"); } },
  { k: "deporte", get l() { return tr("Por deporte"); } },
  { k: "desconectar", get l() { return tr("Desconectar de todo"); } },
  { k: "cultura", get l() { return tr("Historia y cultura"); } },
  { k: "reto", get l() { return tr("Un reto personal"); } },
  { k: "social", get l() { return tr("Conocer gente"); } },
  { k: "proceso", get l() { return tr("Estoy pasando página"); } },
];

export const SOCIABILIDADES: { k: Sociabilidad; l: string; d: string }[] = [
  { k: "charlar", get l() { return tr("Hablo por los codos"); }, get d() { return tr("Las etapas se me pasan charlando"); } },
  { k: "equilibrio", get l() { return tr("Depende del día"); }, get d() { return tr("A ratos converso, a ratos callo"); } },
  { k: "silencio", get l() { return tr("Prefiero el silencio"); }, get d() { return tr("Camino a mi bola, sin forzar"); } },
];

export const MADRUGARES: { k: Madrugar; l: string; d: string }[] = [
  { k: "amanecer", get l() { return tr("Al amanecer"); }, get d() { return tr("En marcha antes de que salga el sol"); } },
  { k: "normal", get l() { return tr("Sin prisa"); }, get d() { return tr("Desayuno tranquilo y salgo a media mañana"); } },
  { k: "tarde", get l() { return tr("Me cuesta arrancar"); }, get d() { return tr("Salgo cuando el cuerpo dice"); } },
];

export const NOCHES: { k: Noche; l: string; d: string }[] = [
  { k: "cama", get l() { return tr("Ducha, cena y cama"); }, get d() { return tr("Recuperar para la etapa siguiente"); } },
  { k: "cana", get l() { return tr("Una caña en la plaza"); }, get d() { return tr("Sentarse a ver pasar el pueblo"); } },
  { k: "explorar", get l() { return tr("A patear el pueblo"); }, get d() { return tr("Aprovechar cada rincón del destino"); } },
];

export const ALOJAMIENTOS: { k: Alojamiento; l: string }[] = [
  { k: "albergue-municipal", get l() { return tr("Albergue municipal"); } },
  { k: "albergue-privado", get l() { return tr("Albergue privado"); } },
  { k: "hostal", get l() { return tr("Hostal u hotel"); } },
  { k: "indiferente", get l() { return tr("Me da igual"); } },
];

export const BUSCAS: { k: Busca; l: string; d: string }[] = [
  { k: "personas", get l() { return tr("Personas"); }, get d() { return tr("Compañía para caminar, de uno en uno"); } },
  { k: "grupo", get l() { return tr("Un grupo"); }, get d() { return tr("Unirme a gente que ya tiene plan"); } },
  { k: "ambos", get l() { return tr("Las dos cosas"); }, get d() { return tr("Lo que surja por el camino"); } },
];

export const PARADAS_LABEL: Record<Parada, string> = registro(
  ["comer", "beber", "fotos", "historia"],
  (k) => ({ comer: tr("Comer"), beber: tr("Café / bar"), fotos: tr("Miradores"), historia: tr("Historia") })[k],
);

export const GENERO_LABEL = registro(
  GENEROS.map((g) => g.k),
  (k) => GENEROS.find((g) => g.k === k)!.l,
);

export const IDIOMA_LABEL = registro(
  IDIOMAS.map((i) => i.k),
  (k) => IDIOMAS.find((i) => i.k === k)!.l,
);

export const MOTIVO_LABEL = registro(
  MOTIVOS.map((m) => m.k),
  (k) => MOTIVOS.find((m) => m.k === k)!.l,
);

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
  avisoMensajes: true,
  avisoGrupos: true,
  avisoConexiones: true,
  avisoActividad: true,
  soloMujeres: false,
  enFiltroGenero: null,
};

/** Paradas favoritas, en el orden en que se muestran. */
export const PARADAS: Parada[] = ["comer", "beber", "fotos", "historia"];
