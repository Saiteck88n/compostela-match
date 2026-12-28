import { STAGES } from "./etapas";
import { localeApp, tr } from "./i18n";
import { AVATARES } from "./tokens";
import type {
  Grupo,
  Modo,
  PerfilCompatible,
  Persona,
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
 * Los km y el número de etapas son la suma de las etapas verificadas de
 * etapas.ts (cambian algo según la variante y la guía).
 */
export const RUTAS: Ruta[] = [
  {
    id: "frances",
    get nombre() { return tr("Camino Francés"); },
    desde: "Saint-Jean-Pied-de-Port",
    km: 764,
    etapas: 33,
    cuota: 45.7,
    get descripcion() { return tr("El clásico. El más señalizado, el más social y el que más albergues tiene."); },
  },
  {
    id: "portugues",
    get nombre() { return tr("Camino Portugués Central"); },
    desde: "Lisboa (o Porto)",
    km: 608,
    etapas: 25,
    cuota: 19,
    get descripcion() { return tr("En pleno auge. Llano, cómodo y con pueblos cada pocos kilómetros."); },
  },
  {
    id: "portugues-costa",
    get nombre() { return tr("Camino Portugués de la Costa"); },
    desde: "Porto",
    km: 271,
    etapas: 13,
    cuota: 16.9,
    get descripcion() { return tr("Junto al Atlántico casi todo el tiempo. La ruta que más crece."); },
  },
  {
    id: "ingles",
    get nombre() { return tr("Camino Inglés"); },
    desde: "Ferrol",
    km: 112,
    etapas: 5,
    cuota: 5.7,
    get descripcion() { return tr("Corto y gallego de principio a fin. Válido para la Compostela."); },
  },
  {
    id: "primitivo",
    get nombre() { return tr("Camino Primitivo"); },
    desde: "Oviedo",
    km: 306,
    etapas: 14,
    cuota: 4.1,
    get descripcion() { return tr("El más antiguo y el más duro: montaña asturiana casi sin descanso."); },
  },
  {
    id: "norte",
    get nombre() { return tr("Camino del Norte"); },
    desde: "Irún",
    km: 821,
    etapas: 36,
    get descripcion() { return tr("Por la cornisa cantábrica. Exigente, verde y con mar constante."); },
  },
  {
    id: "plata",
    get nombre() { return tr("Vía de la Plata"); },
    desde: "Sevilla",
    km: 970,
    etapas: 37,
    get descripcion() { return tr("La más larga. Soledad, dehesa y calor: para peregrinos veteranos."); },
  },
  {
    id: "invierno",
    get nombre() { return tr("Camino de Invierno"); },
    desde: "Ponferrada",
    km: 266,
    etapas: 12,
    get descripcion() { return tr("La alternativa histórica a O Cebreiro cuando la nieve lo cerraba."); },
  },
  {
    id: "finisterre",
    get nombre() { return tr("Camino de Finisterre y Muxía"); },
    desde: "Santiago de Compostela",
    km: 114,
    etapas: 5,
    get descripcion() { return tr("El único que empieza en Santiago. Termina en el fin del mundo."); },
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

/**
 * Km al día en bici, orientativos: unos 50 un día típico según American
 * Pilgrims, unos 55 según spain.info y de 60 a 80 lo más frecuente según pilgrim.es.
 * https://americanpilgrims.org/cycling/
 * https://www.spain.info/es/descubrir-espana/bicicleta-camino-santiago/
 * https://www.pilgrim.es/planificar/camino-santiago-bicicleta/
 */
export const RITMO_KMDIA_BICI: Record<Ritmo, number> = { tranquilo: 50, moderado: 65, rapido: 80 };

export function kmAlDia(ritmo: Ritmo, modo: Modo): number {
  return (modo === "bici" ? RITMO_KMDIA_BICI : RITMO_KMDIA)[ritmo];
}

export const RITMO_LABEL: Record<Ritmo, string> = {
  get tranquilo() { return tr("Tranquilo"); },
  get moderado() { return tr("Moderado"); },
  get rapido() { return tr("Rápido"); },
};

export const RITMOS: Ritmo[] = ["tranquilo", "moderado", "rapido"];

/** Etapas de todas las rutas: ver etapas.ts (datos verificados y sus fuentes). */
export { STAGES };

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
  return new Intl.DateTimeFormat(localeApp(), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
}

/** Días que tardaría el usuario en completar una ruta a su ritmo. */
export function diasEstimados(ritmo: Ritmo, km: number = TOTAL_KM, modo: Modo = "pie"): number {
  return Math.ceil(km / kmAlDia(ritmo, modo));
}

/** Número con el formato del idioma de la app (en español: 45,7 · 1.000 · 21,9). */
export function formatNum(n: number, decimales = 1): string {
  return n.toLocaleString(localeApp(), { maximumFractionDigits: decimales, minimumFractionDigits: 0 });
}

/** Kilómetros que cubres en `dias` a tu ritmo. */
export function kmEnDias(ritmo: Ritmo, dias: number, modo: Modo = "pie"): number {
  return kmAlDia(ritmo, modo) * dias;
}
