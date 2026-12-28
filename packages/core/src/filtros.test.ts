import { describe, expect, it } from "vitest";
import { FILTRO_PERSONAS_TODAS, cuantosFiltros, filtroAParametros, preguntarFiltroGenero } from "./comunidad";

describe("filtros de Descubre", () => {
  it("sin filtros no manda nada ni cuenta nada", () => {
    expect(filtroAParametros(FILTRO_PERSONAS_TODAS)).toEqual({});
    expect(cuantosFiltros(FILTRO_PERSONAS_TODAS)).toBe(0);
  });
  it("manda solo lo elegido y cuenta apartados, no opciones", () => {
    const f = { ...FILTRO_PERSONAS_TODAS, genero: "mujer" as const, edades: ["18-25" as const, "26-35" as const] };
    expect(filtroAParametros(f)).toEqual({ p_genero: "mujer", p_edades: ["18-25", "26-35"] });
    expect(cuantosFiltros(f)).toBe(2);
  });
  it("pregunta solo a quien es visible, declaró hombre o mujer y no ha contestado", () => {
    const p = { genero: "mujer" as const, enFiltroGenero: null, visible: true };
    expect(preguntarFiltroGenero(p)).toBe(true);
    expect(preguntarFiltroGenero({ ...p, enFiltroGenero: false })).toBe(false);
    expect(preguntarFiltroGenero({ ...p, visible: false })).toBe(false);
    expect(preguntarFiltroGenero({ ...p, genero: "sin-decir" })).toBe(false);
  });
});
