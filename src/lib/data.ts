import { Camera, Church, Coffee, MapPin, Utensils } from "lucide-react";
import { AVATARES } from "./tokens";
import type {
  Grupo,
  PerfilCompatible,
  Persona,
  Recomendaciones,
  Ritmo,
  Ruta,
  Stage,
} from "./types";

/**
 * Datos de ejemplo. En la fase 3 esto se sustituye por consultas a la base de
 * datos; la forma de los objetos se mantiene igual para no tocar la interfaz.
 */

/**
 * Rutas del Camino. Kilómetros y número de etapas son las cifras de referencia
 * más publicadas (aproximadas: varían según variante y fuente). Las cuotas de
 * peregrinos son de la Oficina del Peregrino, 2025.
 *
 * Solo el Camino Francés tiene etapas cargadas en STAGES. El resto se muestran
 * con sus datos generales y las etapas quedan pendientes de recopilar: preferimos
 * decir "en preparación" antes que inventarnos etapas y kilómetros.
 */
export const RUTAS: Ruta[] = [
  {
    id: "frances",
    nombre: "Camino Francés",
    desde: "Saint-Jean-Pied-de-Port",
    km: 764,
    etapas: 33,
    cuota: 45.7,
    descripcion: "El clásico. El más señalizado, el más social y el que más albergues tiene.",
  },
  {
    id: "portugues",
    nombre: "Camino Portugués Central",
    desde: "Lisboa (o Porto)",
    km: 620,
    etapas: 25,
    cuota: 19,
    descripcion: "En pleno auge. Llano, cómodo y con pueblos cada pocos kilómetros.",
  },
  {
    id: "portugues-costa",
    nombre: "Camino Portugués de la Costa",
    desde: "Porto",
    km: 260,
    etapas: 12,
    cuota: 16.9,
    descripcion: "Junto al Atlántico casi todo el tiempo. La ruta que más crece.",
  },
  {
    id: "ingles",
    nombre: "Camino Inglés",
    desde: "Ferrol",
    km: 122,
    etapas: 6,
    cuota: 5.7,
    descripcion: "Corto y gallego de principio a fin. Válido para la Compostela.",
  },
  {
    id: "primitivo",
    nombre: "Camino Primitivo",
    desde: "Oviedo",
    km: 321,
    etapas: 14,
    cuota: 4.1,
    descripcion: "El más antiguo y el más duro: montaña asturiana casi sin descanso.",
  },
  {
    id: "norte",
    nombre: "Camino del Norte",
    desde: "Irún",
    km: 825,
    etapas: 34,
    descripcion: "Por la cornisa cantábrica. Exigente, verde y con mar constante.",
  },
  {
    id: "plata",
    nombre: "Vía de la Plata",
    desde: "Sevilla",
    km: 1000,
    etapas: 38,
    descripcion: "La más larga. Soledad, dehesa y calor: para peregrinos veteranos.",
  },
  {
    id: "invierno",
    nombre: "Camino de Invierno",
    desde: "Ponferrada",
    km: 263,
    etapas: 10,
    descripcion: "La alternativa histórica a O Cebreiro cuando la nieve lo cerraba.",
  },
  {
    id: "finisterre",
    nombre: "Camino de Finisterre y Muxía",
    desde: "Santiago de Compostela",
    km: 119,
    etapas: 5,
    descripcion: "El único que empieza en Santiago. Termina en el fin del mundo.",
  },
];

export const RUTA_POR_DEFECTO = "frances";

export function rutaPorId(id: string): Ruta {
  return RUTAS.find((r) => r.id === id) ?? RUTAS[0];
}

/** Etapas cargadas de una ruta, en orden. Vacío si aún no están recopiladas. */
export function etapasDeRuta(rutaId: string): Stage[] {
  return STAGES.filter((s) => s.rutaId === rutaId).sort((a, b) => a.orden - b.orden);
}

export const TOTAL_KM = 780;

export const RITMO_KMDIA: Record<Ritmo, number> = {
  tranquilo: 16,
  moderado: 23,
  rapido: 32,
};

export const RITMO_LABEL: Record<Ritmo, string> = {
  tranquilo: "Tranquilo",
  moderado: "Moderado",
  rapido: "Rápido",
};

export const RITMOS: Ritmo[] = ["tranquilo", "moderado", "rapido"];

/** Etapas destacadas. Por ahora solo del Camino Francés (8 de sus 33). */
export const STAGES: Stage[] = [
  { id: 1, rutaId: "frances", orden: 1, from: "Saint-Jean-Pied-de-Port", to: "Roncesvalles", km: 25, terrain: "Pirineos", pois: [{ n: "Puerta de Santiago", i: Church }, { n: "Colegiata de Roncesvalles", i: Church }] },
  { id: 2, rutaId: "frances", orden: 2, from: "Pamplona", to: "Puente la Reina", km: 24, terrain: "Llano", pois: [{ n: "Alto del Perdón", i: Camera }, { n: "Puente medieval", i: Camera }] },
  { id: 3, rutaId: "frances", orden: 3, from: "Logroño", to: "Nájera", km: 29, terrain: "Viñedos", pois: [{ n: "Bodegas de La Rioja", i: Utensils }, { n: "Sta. María la Real", i: Church }] },
  { id: 4, rutaId: "frances", orden: 4, from: "Burgos", to: "Hornillos del Camino", km: 21, terrain: "Meseta", pois: [{ n: "Iglesia San Román", i: Church }, { n: "Café de trail", i: Coffee }] },
  { id: 5, rutaId: "frances", orden: 5, from: "León", to: "Astorga", km: 49, terrain: "Meseta larga", pois: [{ n: "Palacio de Gaudí", i: Camera }, { n: "Catedral de Astorga", i: Church }] },
  { id: 6, rutaId: "frances", orden: 6, from: "Ponferrada", to: "Villafranca del Bierzo", km: 24, terrain: "Bierzo", pois: [{ n: "Puerta del Perdón", i: Church }, { n: "Bodegas del Bierzo", i: Utensils }] },
  { id: 7, rutaId: "frances", orden: 7, from: "Sarria", to: "Portomarín", km: 22, terrain: "Galicia verde", pois: [{ n: "Iglesia de San Juan", i: Church }, { n: "Mirador del embalse", i: Camera }] },
  { id: 8, rutaId: "frances", orden: 8, from: "Arzúa", to: "Santiago de Compostela", km: 39, terrain: "Llegada", pois: [{ n: "Catedral, Obradoiro", i: MapPin }, { n: "Queso de Arzúa", i: Utensils }] },
];

/** Recomendaciones ilustrativas por localidad de fin de etapa. */
export const RECOMENDACIONES: Record<number, Recomendaciones> = {
  1: {
    alojamiento: [
      { nombre: "Albergue Municipal Roncesvalles", tipo: "Albergue", precio: "€", rating: 4.3 },
      { nombre: "Hotel Roncesvalles", tipo: "Hotel", precio: "€€€", rating: 4.6 },
    ],
    restaurantes: [
      { nombre: "Casa Sabina", tipo: "Cocina navarra", precio: "€€", rating: 4.4 },
      { nombre: "La Posada", tipo: "Menú del peregrino", precio: "€", rating: 4.1 },
    ],
    ocio: [
      { nombre: "Colegiata de Roncesvalles", tipo: "Visita nocturna", precio: "€", rating: 4.7 },
      { nombre: "Bosque de Irati (excursión)", tipo: "Naturaleza", precio: "€", rating: 4.8 },
    ],
  },
  2: {
    alojamiento: [
      { nombre: "Albergue Los Romeros", tipo: "Albergue", precio: "€", rating: 4.2 },
      { nombre: "Hostal El Cerco", tipo: "Hostal", precio: "€€", rating: 4.3 },
    ],
    restaurantes: [
      { nombre: "Bar Jacobeo", tipo: "Tapas", precio: "€", rating: 4.0 },
      { nombre: "Mesón del Peregrino", tipo: "Cocina navarra", precio: "€€", rating: 4.5 },
    ],
    ocio: [
      { nombre: "Iglesia del Crucifijo", tipo: "Patrimonio", precio: "€", rating: 4.3 },
      { nombre: "Puente románico", tipo: "Mirador", precio: "€", rating: 4.6 },
    ],
  },
  3: {
    alojamiento: [
      { nombre: "Albergue Puerta de Nájera", tipo: "Albergue", precio: "€", rating: 4.1 },
      { nombre: "Hotel Duques de Nájera", tipo: "Hotel", precio: "€€€", rating: 4.5 },
    ],
    restaurantes: [
      { nombre: "Bodega Familiar Nájera", tipo: "Vinos + tapas", precio: "€€", rating: 4.6 },
      { nombre: "Asador Las Peñas", tipo: "Cocina riojana", precio: "€€", rating: 4.4 },
    ],
    ocio: [
      { nombre: "Monasterio Santa María la Real", tipo: "Cultura", precio: "€", rating: 4.7 },
      { nombre: "Cata de vinos de bodega local", tipo: "Enoturismo", precio: "€€", rating: 4.8 },
    ],
  },
  4: {
    alojamiento: [
      { nombre: "Albergue De Sol a Sol", tipo: "Albergue", precio: "€", rating: 4.0 },
      { nombre: "Hostal Meseta", tipo: "Hostal", precio: "€€", rating: 4.2 },
    ],
    restaurantes: [
      { nombre: "Café-Bar Manolo", tipo: "Menú del día", precio: "€", rating: 4.1 },
      { nombre: "El Rincón de la Meseta", tipo: "Cocina castellana", precio: "€€", rating: 4.3 },
    ],
    ocio: [
      { nombre: "Iglesia de San Román", tipo: "Patrimonio", precio: "€", rating: 4.2 },
      { nombre: "Terraza mirador al atardecer", tipo: "Ocio tranquilo", precio: "€", rating: 4.5 },
    ],
  },
  5: {
    alojamiento: [
      { nombre: "Albergue San Javier", tipo: "Albergue", precio: "€", rating: 4.2 },
      { nombre: "Hotel Astur Plaza", tipo: "Hotel", precio: "€€€", rating: 4.6 },
    ],
    restaurantes: [
      { nombre: "Restaurante Las Termas", tipo: "Cocina maragata", precio: "€€", rating: 4.5 },
      { nombre: "Sidrería El Rincón", tipo: "Sidrería", precio: "€€", rating: 4.3 },
    ],
    ocio: [
      { nombre: "Palacio de Gaudí", tipo: "Cultura", precio: "€€", rating: 4.8 },
      { nombre: "Museo del Chocolate", tipo: "Curiosidad local", precio: "€", rating: 4.4 },
    ],
  },
  6: {
    alojamiento: [
      { nombre: "Albergue del Bierzo", tipo: "Albergue", precio: "€", rating: 4.1 },
      { nombre: "Hostal Puerta del Perdón", tipo: "Hostal", precio: "€€", rating: 4.4 },
    ],
    restaurantes: [
      { nombre: "Bodega y Tapería Bierzo", tipo: "Vinos + tapas", precio: "€€", rating: 4.6 },
      { nombre: "Restaurante La Charola", tipo: "Cocina del Bierzo", precio: "€€", rating: 4.5 },
    ],
    ocio: [
      { nombre: "Iglesia de Santiago (Puerta del Perdón)", tipo: "Patrimonio", precio: "€", rating: 4.7 },
      { nombre: "Ruta de bodegas del Bierzo", tipo: "Enoturismo", precio: "€€", rating: 4.7 },
    ],
  },
  7: {
    alojamiento: [
      { nombre: "Albergue Ferramenteiro", tipo: "Albergue", precio: "€", rating: 4.3 },
      { nombre: "Hotel Villajardín", tipo: "Hotel", precio: "€€€", rating: 4.6 },
    ],
    restaurantes: [
      { nombre: "Pulpería A Solaina", tipo: "Cocina gallega", precio: "€€", rating: 4.7 },
      { nombre: "O Mirador", tipo: "Cocina gallega", precio: "€€", rating: 4.5 },
    ],
    ocio: [
      { nombre: "Mirador del embalse de Belesar", tipo: "Naturaleza", precio: "€", rating: 4.8 },
      { nombre: "Iglesia de San Juan", tipo: "Patrimonio", precio: "€", rating: 4.3 },
    ],
  },
  8: {
    alojamiento: [
      { nombre: "Albergue Seminario Menor", tipo: "Albergue", precio: "€", rating: 4.4 },
      { nombre: "Hotel Compostela", tipo: "Hotel", precio: "€€€", rating: 4.7 },
    ],
    restaurantes: [
      { nombre: "Mercado de Abastos", tipo: "Tapas y marisco", precio: "€€", rating: 4.7 },
      { nombre: "Restaurante Obradoiro", tipo: "Cocina gallega", precio: "€€€", rating: 4.6 },
    ],
    ocio: [
      { nombre: "Catedral y Praza do Obradoiro", tipo: "Imprescindible", precio: "€", rating: 4.9 },
      { nombre: "Casco histórico de noche", tipo: "Paseo nocturno", precio: "€", rating: 4.8 },
    ],
  },
};

export const PERSONAS: Persona[] = [
  { id: 1, nombre: "Elena", edad: 29, modo: "pie", ritmo: "moderado", rutaId: "frances", etapa: 3, bio: "Prefiero parar en cada bodega del camino.", color: AVATARES[1] },
  { id: 2, nombre: "Marco", edad: 34, modo: "bici", ritmo: "rapido", rutaId: "frances", etapa: 4, bio: "En bici, con ganas de compañía para las cuestas.", color: AVATARES[0] },
  { id: 3, nombre: "Sofía", edad: 25, modo: "pie", ritmo: "tranquilo", rutaId: "frances", etapa: 7, bio: "Foto en cada mirador, café en cada pueblo.", color: AVATARES[2] },
  { id: 4, nombre: "Diego", edad: 41, modo: "pie", ritmo: "moderado", rutaId: "portugues-costa", etapa: 1, bio: "Segunda vez en el Camino, primera vez sin prisa.", color: AVATARES[3] },
  { id: 5, nombre: "Laura", edad: 31, modo: "bici", ritmo: "moderado", rutaId: "frances", etapa: 5, bio: "Buscando grupo para las etapas de la Meseta.", color: AVATARES[4] },
];

export const GRUPOS_DEMO: Grupo[] = [
  { id: 101, nombre: "Los Buen Ritmo", modo: "pie", ritmo: "moderado", rutaId: "frances", etapa: 3, fecha: "2026-09-12", plazasTotal: 5, plazasOcupadas: 3, descripcion: "Grupo mixto, nos gusta parar en cada bar de vinos.", miembros: [AVATARES[1], AVATARES[4], AVATARES[0]] },
  { id: 102, nombre: "Bike Pilgrims", modo: "bici", ritmo: "rapido", rutaId: "frances", etapa: 4, fecha: "2026-10-03", plazasTotal: 4, plazasOcupadas: 2, descripcion: "Etapas largas en bici, ritmo alto y buen ánimo.", miembros: [AVATARES[0], AVATARES[1]] },
  { id: 103, nombre: "Paso a Paso", modo: "pie", ritmo: "tranquilo", rutaId: "primitivo", etapa: 1, fecha: "2026-09-20", plazasTotal: 6, plazasOcupadas: 4, descripcion: "Fotos, historia y sin prisa por llegar.", miembros: [AVATARES[4], AVATARES[0], AVATARES[1], AVATARES[2]] },
  { id: 104, nombre: "Ruedas Meseta", modo: "bici", ritmo: "moderado", rutaId: "frances", etapa: 5, fecha: "2026-09-08", plazasTotal: 3, plazasOcupadas: 1, descripcion: "Cruzando la Meseta en bici, buscamos 2 más.", miembros: [AVATARES[0]] },
];

/**
 * Compatibilidad. Los pesos están aquí a propósito: cuando haya backend, esta
 * misma fórmula se mueve al servidor y se hace configurable.
 */
export function compatPersona(profile: PerfilCompatible, p: Persona): number {
  let s = 20;
  // La ruta pesa más que nada: en rutas distintas no os vais a cruzar nunca.
  if (profile.rutaId === p.rutaId) {
    s += 30;
    if (Math.abs(profile.etapa - p.etapa) <= 1) s += 14;
  }
  if (profile.modo === p.modo) s += 20;
  if (profile.ritmo === p.ritmo) s += 18;
  return Math.min(s, 99);
}

export function compatGrupo(profile: PerfilCompatible, g: Grupo): number {
  let s = 18;
  if (profile.rutaId === g.rutaId) {
    s += 30;
    if (Math.abs(profile.etapa - g.etapa) <= 1) s += 15;
  }
  if (profile.modo === g.modo) s += 20;
  if (profile.ritmo === g.ritmo) s += 18;
  return Math.min(s, 99);
}

/**
 * Las fechas se guardan siempre en ISO ("2026-09-12") — es lo que devuelve el
 * <input type="date"> y lo que espera la base de datos. Esta función es la
 * única que las convierte a texto legible ("12 sept").
 * Forzamos zona UTC para que la fecha no baile un día según el huso horario.
 */
export function formatFecha(iso: string): string {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
}

/** Días que tardaría el usuario en completar una ruta a su ritmo. */
export function diasEstimados(ritmo: Ritmo, km: number = TOTAL_KM): number {
  return Math.ceil(km / RITMO_KMDIA[ritmo]);
}
