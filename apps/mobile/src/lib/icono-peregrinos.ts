import { C } from "@compostela/core";

/**
 * Icono anónimo del mapa: una persona caminando con bordón y cuánta gente hay
 * hoy en la etapa. Se pinta a mitad de etapa, nunca donde está alguien.
 */
export const CSS_PEREGRINOS = `width:max-content;height:34px;padding:0 9px 0 6px;box-sizing:border-box;border-radius:17px;display:flex;align-items:center;gap:3px;background:${C.coralFuerte};color:${C.blanco};border:3px solid ${C.blanco};font:700 13px/1 Inter,system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.25)`;

export const SVG_PEREGRINO =
  '<svg width="18" height="20" viewBox="0 0 18 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="3" r="2" fill="currentColor" stroke="none"/><path d="M8 7v5l-3 6M8 12l3 6M8 8l5 2M15 6v12"/></svg>';

/** Ancho aproximado, para centrarlo sobre la ruta. */
export const TAMANO_PEREGRINOS: [number, number] = [48, 34];
