import { Camera, Church, Coffee, MapPin, Utensils } from "lucide-react";
import { C } from "./tokens";
import type {
  Grupo,
  Persona,
  Profile,
  Recomendaciones,
  Ritmo,
  Stage,
} from "./types";

/**
 * Datos de ejemplo. En la fase 3 esto se sustituye por consultas a la base de
 * datos; la forma de los objetos se mantiene igual para no tocar la interfaz.
 */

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

export const STAGES: Stage[] = [
  { id: 1, from: "Saint-Jean-Pied-de-Port", to: "Roncesvalles", km: 25, terrain: "Pirineos", pois: [{ n: "Puerta de Santiago", i: Church }, { n: "Colegiata de Roncesvalles", i: Church }] },
  { id: 2, from: "Pamplona", to: "Puente la Reina", km: 24, terrain: "Llano", pois: [{ n: "Alto del Perdón", i: Camera }, { n: "Puente medieval", i: Camera }] },
  { id: 3, from: "Logroño", to: "Nájera", km: 29, terrain: "Viñedos", pois: [{ n: "Bodegas de La Rioja", i: Utensils }, { n: "Sta. María la Real", i: Church }] },
  { id: 4, from: "Burgos", to: "Hornillos del Camino", km: 21, terrain: "Meseta", pois: [{ n: "Iglesia San Román", i: Church }, { n: "Café de trail", i: Coffee }] },
  { id: 5, from: "León", to: "Astorga", km: 49, terrain: "Meseta larga", pois: [{ n: "Palacio de Gaudí", i: Camera }, { n: "Catedral de Astorga", i: Church }] },
  { id: 6, from: "Ponferrada", to: "Villafranca del Bierzo", km: 24, terrain: "Bierzo", pois: [{ n: "Puerta del Perdón", i: Church }, { n: "Bodegas del Bierzo", i: Utensils }] },
  { id: 7, from: "Sarria", to: "Portomarín", km: 22, terrain: "Galicia verde", pois: [{ n: "Iglesia de San Juan", i: Church }, { n: "Mirador del embalse", i: Camera }] },
  { id: 8, from: "Arzúa", to: "Santiago de Compostela", km: 39, terrain: "Llegada", pois: [{ n: "Catedral, Obradoiro", i: MapPin }, { n: "Queso de Arzúa", i: Utensils }] },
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
  { id: 1, nombre: "Elena", edad: 29, modo: "pie", ritmo: "moderado", etapa: 3, bio: "Prefiero parar en cada bodega del camino.", color: C.coral },
  { id: 2, nombre: "Marco", edad: 34, modo: "bici", ritmo: "rapido", etapa: 4, bio: "En bici, con ganas de compañía para las cuestas.", color: C.sky },
  { id: 3, nombre: "Sofía", edad: 25, modo: "pie", ritmo: "tranquilo", etapa: 7, bio: "Foto en cada mirador, café en cada pueblo.", color: C.gold },
  { id: 4, nombre: "Diego", edad: 41, modo: "pie", ritmo: "moderado", etapa: 6, bio: "Segunda vez en el Camino, primera vez sin prisa.", color: C.coral },
  { id: 5, nombre: "Laura", edad: 31, modo: "bici", ritmo: "moderado", etapa: 5, bio: "Buscando grupo para las etapas de la Meseta.", color: C.sky },
];

export const GRUPOS_DEMO: Grupo[] = [
  { id: 101, nombre: "Los Buen Ritmo", modo: "pie", ritmo: "moderado", etapa: 3, fecha: "2026-09-12", plazasTotal: 5, plazasOcupadas: 3, descripcion: "Grupo mixto, nos gusta parar en cada bar de vinos.", miembros: [C.coral, C.gold, C.sky] },
  { id: 102, nombre: "Bike Pilgrims", modo: "bici", ritmo: "rapido", etapa: 4, fecha: "2026-10-03", plazasTotal: 4, plazasOcupadas: 2, descripcion: "Etapas largas en bici, ritmo alto y buen ánimo.", miembros: [C.sky, C.coral] },
  { id: 103, nombre: "Paso a Paso", modo: "pie", ritmo: "tranquilo", etapa: 7, fecha: "2026-09-20", plazasTotal: 6, plazasOcupadas: 4, descripcion: "Fotos, historia y sin prisa por llegar.", miembros: [C.gold, C.sky, C.coral, C.gold] },
  { id: 104, nombre: "Ruedas Meseta", modo: "bici", ritmo: "moderado", etapa: 5, fecha: "2026-09-08", plazasTotal: 3, plazasOcupadas: 1, descripcion: "Cruzando la Meseta en bici, buscamos 2 más.", miembros: [C.sky] },
];

/**
 * Compatibilidad. Los pesos están aquí a propósito: cuando haya backend, esta
 * misma fórmula se mueve al servidor y se hace configurable.
 */
export function compatPersona(profile: Profile, p: Persona): number {
  let s = 45;
  if (profile.modo === p.modo) s += 20;
  if (profile.ritmo === p.ritmo) s += 20;
  if (Math.abs(profile.etapa - p.etapa) <= 1) s += 15;
  return Math.min(s, 99);
}

export function compatGrupo(profile: Profile, g: Grupo): number {
  let s = 40;
  if (profile.modo === g.modo) s += 22;
  if (profile.ritmo === g.ritmo) s += 22;
  if (Math.abs(profile.etapa - g.etapa) <= 1) s += 16;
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

/** Días que tardaría el usuario en completar el Camino a su ritmo. */
export function diasEstimados(ritmo: Ritmo): number {
  return Math.ceil(TOTAL_KM / RITMO_KMDIA[ritmo]);
}
