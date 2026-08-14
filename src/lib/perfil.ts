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
  edad: 30,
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
};

// ---------- Persistencia ----------

/**
 * Mientras no haya backend el perfil vive en el navegador. La versión va en la
 * clave: si algún día cambia la forma del perfil, los viejos se ignoran solos en
 * lugar de romper la app.
 */
const CLAVE = "compostela-match:perfil:v1";

/**
 * El perfil se expone como un "store" externo para poder leerlo con
 * useSyncExternalStore. Así la página no necesita leer localStorage dentro de un
 * efecto (que provocaría renders en cascada) ni arriesgar un desajuste de
 * hidratación entre servidor y navegador.
 */
const oyentes = new Set<() => void>();

/** Cacheamos el texto crudo para devolver siempre la MISMA referencia si no cambió. */
let brutoCache: string | null = null;
let perfilCache: PerfilUsuario | null = null;

function avisar() {
  for (const fn of oyentes) fn();
}

export function suscribirPerfil(fn: () => void): () => void {
  oyentes.add(fn);
  return () => {
    oyentes.delete(fn);
  };
}

/** Snapshot en el navegador. */
export function leerPerfil(): PerfilUsuario | null {
  try {
    const bruto = window.localStorage.getItem(CLAVE);
    if (bruto !== brutoCache) {
      brutoCache = bruto;
      // Modo privado, cuota llena o JSON corrupto: usuario nuevo.
      perfilCache = bruto
        ? { ...PERFIL_VACIO, ...(JSON.parse(bruto) as PerfilUsuario) }
        : null;
    }
    return perfilCache;
  } catch {
    return null;
  }
}

/**
 * Snapshot en el servidor: `undefined` significa "todavía no se sabe". Evita
 * que a un usuario con perfil le parpadee la pantalla de bienvenida.
 */
export function leerPerfilServidor(): undefined {
  return undefined;
}

export function guardarPerfil(perfil: PerfilUsuario): boolean {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(perfil));
    avisar();
    return true;
  } catch {
    return false;
  }
}

export function borrarPerfil() {
  try {
    window.localStorage.removeItem(CLAVE);
    avisar();
  } catch {
    // Si no se puede borrar, no hay nada que hacer desde aquí.
  }
}

// ---------- Foto ----------

const FOTO_LADO_MAX = 512;
const FOTO_CALIDAD = 0.82;
/** Límite del archivo original, antes de reducirlo. */
export const FOTO_BYTES_MAX = 15 * 1024 * 1024;

/**
 * Convierte la foto elegida en un cuadrado de 512px como data URL. Reducirla es
 * imprescindible: una foto de móvil son varios MB y el almacenamiento del
 * navegador ronda los 5 MB en total.
 */
export function fotoDesdeArchivo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Ese archivo no es una imagen."));
      return;
    }
    if (file.size > FOTO_BYTES_MAX) {
      reject(new Error("La imagen es demasiado grande."));
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      // Recorte cuadrado centrado, para que todos los avatares encajen igual.
      const lado = Math.min(img.width, img.height);
      const sx = (img.width - lado) / 2;
      const sy = (img.height - lado) / 2;

      const canvas = document.createElement("canvas");
      canvas.width = FOTO_LADO_MAX;
      canvas.height = FOTO_LADO_MAX;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("No se pudo procesar la imagen."));
        return;
      }
      ctx.drawImage(img, sx, sy, lado, lado, 0, 0, FOTO_LADO_MAX, FOTO_LADO_MAX);
      resolve(canvas.toDataURL("image/jpeg", FOTO_CALIDAD));
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo leer la imagen."));
    };

    img.src = url;
  });
}
