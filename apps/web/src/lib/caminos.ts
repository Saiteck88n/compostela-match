import { RUTAS, etapasDeRuta, type Ruta, type Stage } from "@compostela/core";

/**
 * Páginas públicas por ruta y por etapa (para que nos encuentren en Google).
 * Solo datos estáticos del núcleo: nada de usuarios ni recuentos en vivo.
 */

/** «Puente la Reina / Gares» → «puente-la-reina-gares». */
export function slug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const slugEtapa = (e: Stage) => `${e.orden}-${slug(e.from)}-${slug(e.to)}`;

export function rutasConEtapas(): { ruta: Ruta; etapas: Stage[] }[] {
  return RUTAS.map((ruta) => ({ ruta, etapas: etapasDeRuta(ruta.id) })).filter((r) => r.etapas.length > 0);
}

export function buscarRuta(id: string) {
  return rutasConEtapas().find((r) => r.ruta.id === id) ?? null;
}

/** La etapa por su slug; vale también con solo el número («5»). */
export function buscarEtapa(rutaId: string, s: string) {
  const r = buscarRuta(rutaId);
  const n = Number.parseInt(s, 10);
  const etapa = r?.etapas.find((e) => e.orden === n) ?? null;
  return r && etapa ? { ...r, etapa } : null;
}

export const formatKm = (km: number) => km.toLocaleString("es-ES", { maximumFractionDigits: 1 });
