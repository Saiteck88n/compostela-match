import { describe, expect, it } from "vitest";
import {
  FILTRO_PERSONAS_TODAS,
  cuantosFiltros,
  edadesDeRango,
  filtroAParametros,
  moverRango,
  rangoDeTramos,
  tramosDeRango,
} from "./comunidad";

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
  it("deja elegir varios ritmos y cuentan como un apartado", () => {
    const f = { ...FILTRO_PERSONAS_TODAS, ritmos: ["tranquilo" as const, "moderado" as const] };
    expect(filtroAParametros(f)).toEqual({ p_ritmos: ["tranquilo", "moderado"] });
    expect(cuantosFiltros(f)).toBe(1);
  });
});

describe("barra de edad", () => {
  const todo = { desde: 0, hasta: 6 };
  it("entera va de 18 a +66 y no filtra", () => {
    expect(rangoDeTramos([])).toEqual(todo);
    expect(tramosDeRango(todo)).toEqual([]);
    expect(edadesDeRango(todo)).toEqual({ min: "18", max: "+66" });
  });
  it("da los tramos entre las dos bolas, y vuelve a la misma posición", () => {
    const r = { desde: 1, hasta: 3 };
    expect(tramosDeRango(r)).toEqual(["26-35", "36-45"]);
    expect(rangoDeTramos(tramosDeRango(r))).toEqual(r);
    expect(edadesDeRango(r)).toEqual({ min: "26", max: "45" });
    expect(edadesDeRango({ desde: 5, hasta: 6 })).toEqual({ min: "66", max: "+66" });
  });
  it("las bolas no se cruzan ni se salen", () => {
    expect(moverRango({ desde: 1, hasta: 3 }, "desde", 5)).toEqual({ desde: 2, hasta: 3 });
    expect(moverRango({ desde: 1, hasta: 3 }, "hasta", 0)).toEqual({ desde: 1, hasta: 2 });
    expect(moverRango(todo, "desde", -2)).toEqual(todo);
    expect(moverRango(todo, "hasta", 9)).toEqual(todo);
  });
});
