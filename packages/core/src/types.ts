export type Modo = "pie" | "bici";
export type Ritmo = "tranquilo" | "moderado" | "rapido";
export type Parada = "comer" | "beber" | "fotos" | "historia";

export type Genero = "hombre" | "mujer" | "no-binario" | "sin-decir";
export type Idioma = "es" | "gl" | "en" | "fr" | "de" | "it" | "pt" | "eu" | "ca" | "nl" | "pl" | "zh" | "ko" | "ja";

/** Por qué haces el Camino. */
export type Motivo =
  | "espiritual"
  | "deporte"
  | "desconectar"
  | "cultura"
  | "reto"
  | "social"
  | "proceso";

/** Cuánto hablas mientras caminas. */
export type Sociabilidad = "charlar" | "equilibrio" | "silencio";

/** A qué hora arrancas la etapa. */
export type Madrugar = "amanecer" | "normal" | "tarde";

/** Qué haces al llegar al destino. */
export type Noche = "cama" | "cana" | "explorar";

export type Alojamiento =
  | "albergue-municipal"
  | "albergue-privado"
  | "hostal"
  | "indiferente";

/** A quién buscas en la app. */
export type Busca = "personas" | "grupo" | "ambos";

/**
 * Perfil completo del usuario, tal y como se rellena en la bienvenida.
 * Mientras no haya backend se guarda en el dispositivo (localStorage en web,
 * AsyncStorage en el móvil).
 */
export type PerfilUsuario = {
  // Quién eres
  usuario: string;
  edad: number;
  /**
   * Fecha de nacimiento en ISO ("1990-05-12"). La edad se calcula a partir de
   * ella (también en el servidor). Vacía solo en perfiles antiguos.
   */
  fechaNacimiento: string;
  genero: Genero;
  /** Foto obligatoria, como data URL ya reducida de tamaño. */
  foto: string;
  descripcion: string;
  idiomas: Idioma[];
  /** Ciudad o país de origen. Opcional. */
  origen: string;

  // Cómo caminas
  modo: Modo;
  ritmo: Ritmo;
  dias: number;
  /** Fecha de inicio en ISO ("2026-09-12"). */
  fechaInicio: string;
  /** Ruta elegida (ver RUTAS en lib/data.ts). */
  rutaId: string;
  /** Etapa de la ruta por la que empiezas. */
  etapa: number;
  alojamiento: Alojamiento;

  // Cómo eres
  motivo: Motivo;
  sociabilidad: Sociabilidad;
  madrugar: Madrugar;
  noche: Noche;

  // Qué buscas
  paradas: Parada[];
  busca: Busca;

  /** Si aparece en Descubre. Se puede ocultar en cualquier momento. */
  visible: boolean;
  /** Confirmaciones de lectura en el chat (recíprocas). */
  confirmarLectura: boolean;
  /** Avisos push que quiere recibir (si los activa en su móvil). */
  avisoMensajes: boolean;
  avisoGrupos: boolean;
  avisoConexiones: boolean;
  /** «Más peregrinos en tu etapa» (como mucho uno al día, sin nombres). */
  avisoActividad: boolean;
  /** Solo para mujeres: ver y ser vista solo por mujeres. */
  soloMujeres: boolean;
  /** Si sale cuando alguien filtra por hombre o mujer. null: aún no ha elegido (no sale). */
  enFiltroGenero: boolean | null;
};

/** Lo mínimo que necesita el cálculo de compatibilidad. */
export type PerfilCompatible = Pick<
  PerfilUsuario,
  "modo" | "ritmo" | "etapa" | "rutaId"
>;

/**
 * Una ruta del Camino. El modelo no asume que solo exista el Francés: las etapas
 * cuelgan de la ruta, no al contrario.
 */
export type Ruta = {
  id: string;
  nombre: string;
  /** Punto de partida habitual de la ruta. */
  desde: string;
  /** Kilómetros aproximados del recorrido completo. */
  km: number;
  /** Número de etapas de referencia. */
  etapas: number;
  /**
   * Porcentaje de peregrinos que la hicieron en 2025, según la Oficina del
   * Peregrino. Solo lo tenemos de las rutas más transitadas; en el resto va sin
   * poner, antes que inventar una cifra.
   */
  cuota?: number;
  descripcion: string;
};

/**
 * Icono de un punto de interés. Es una clave y no un componente para que el
 * núcleo no dependa de ninguna librería de interfaz: cada app (web o móvil)
 * decide cómo pintar cada clave.
 */
export type IconoPoi = "iglesia" | "camara" | "comida" | "cafe" | "lugar";

export type Poi = { n: string; i: IconoPoi };

export type Stage = {
  id: number;
  rutaId: string;
  from: string;
  to: string;
  km: number;
  terrain: string;
  pois: Poi[];
  /** Posición dentro de la ruta, para poder ordenar y filtrar por origen. */
  orden: number;
  /** Coordenadas del pueblo de llegada (null si no es un núcleo urbano). */
  lat: number | null;
  lon: number | null;
  /** Coordenadas de la salida, solo en la primera etapa. */
  latFrom?: number;
  lonFrom?: number;
};

export type Persona = {
  id: number;
  nombre: string;
  edad: number;
  modo: Modo;
  ritmo: Ritmo;
  rutaId: string;
  etapa: number;
  bio: string;
  color: string;
};

export type Grupo = {
  id: number;
  nombre: string;
  modo: Modo;
  ritmo: Ritmo;
  rutaId: string;
  etapa: number;
  /** Fecha de inicio en ISO ("2026-09-12"). Usa formatFecha() para mostrarla. */
  fecha: string;
  plazasTotal: number;
  plazasOcupadas: number;
  descripcion: string;
  miembros: string[];
};

export type TabKey = "perfil" | "ruta" | "descubre" | "grupos";
