import { describe, expect, it } from "vitest";
import {
  formatNum,
  kmEnDias,
  compatGrupo,
  compatPersona,
  diasEstimados,
  etapasDeRuta,
  formatFecha,
  GRUPOS_DEMO,
  PERSONAS,
  RUTAS,
  rutaPorId,
  STAGES,
} from "./data";
import type { Grupo, PerfilCompatible, Persona } from "./types";

const yo: PerfilCompatible = { modo: "pie", ritmo: "moderado", etapa: 3, rutaId: "frances" };

const persona = (p: Partial<Persona> = {}): Persona => ({
  id: 1,
  nombre: "Test",
  edad: 30,
  modo: "pie",
  ritmo: "moderado",
  rutaId: "frances",
  etapa: 3,
  bio: "",
  color: "#000",
  ...p,
});

const grupo = (g: Partial<Grupo> = {}): Grupo => ({
  id: 1,
  nombre: "G",
  modo: "pie",
  ritmo: "moderado",
  rutaId: "frances",
  etapa: 3,
  fecha: "2026-09-12",
  plazasTotal: 4,
  plazasOcupadas: 1,
  descripcion: "",
  miembros: [],
  ...g,
});

describe("compatPersona", () => {
  it("limita la coincidencia total a 99", () => {
    expect(compatPersona(yo, persona())).toBe(99);
  });

  it("sin nada en común da la base", () => {
    expect(
      compatPersona(yo, persona({ rutaId: "norte", modo: "bici", ritmo: "rapido" })),
    ).toBe(20);
  });

  it("la cercanía de etapa solo cuenta en la misma ruta", () => {
    const otraRuta = compatPersona(yo, persona({ rutaId: "norte" }));
    const lejos = compatPersona(yo, persona({ etapa: 8 }));
    const cerca = compatPersona(yo, persona({ etapa: 4 }));
    expect(otraRuta).toBe(20 + 20 + 18);
    expect(lejos).toBe(20 + 30 + 20 + 18);
    expect(cerca).toBeGreaterThan(lejos);
  });

  it("la ruta pesa más que cualquier otro criterio", () => {
    const soloRuta = compatPersona(yo, persona({ modo: "bici", ritmo: "rapido", etapa: 8 }));
    const soloModo = compatPersona(yo, persona({ rutaId: "norte", ritmo: "rapido" }));
    expect(soloRuta).toBeGreaterThan(soloModo);
  });

  it("siempre está entre 0 y 99 con los datos de ejemplo", () => {
    for (const p of PERSONAS) {
      const s = compatPersona(yo, p);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(99);
    }
  });
});

describe("compatGrupo", () => {
  it("limita a 99 y da la base sin coincidencias", () => {
    expect(compatGrupo(yo, grupo())).toBe(99);
    expect(compatGrupo(yo, grupo({ rutaId: "norte", modo: "bici", ritmo: "rapido" }))).toBe(18);
  });

  it("los grupos de ejemplo son coherentes", () => {
    for (const g of GRUPOS_DEMO) {
      expect(g.plazasOcupadas).toBeLessThanOrEqual(g.plazasTotal);
      expect(RUTAS.some((r) => r.id === g.rutaId)).toBe(true);
      expect(formatFecha(g.fecha)).not.toBe("");
    }
  });
});

describe("formatFecha", () => {
  it("formatea ISO sin depender del huso horario", () => {
    expect(formatFecha("2026-09-12")).toMatch(/^12 sept/);
    expect(formatFecha("2026-01-01")).toMatch(/^1 ene/);
  });

  it("devuelve vacío con entradas inválidas", () => {
    expect(formatFecha("")).toBe("");
    expect(formatFecha("no-es-fecha")).toBe("");
  });
});

describe("rutas y etapas", () => {
  it("los ids de ruta son únicos", () => {
    const ids = RUTAS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("rutaPorId cae en la primera ruta si no existe", () => {
    expect(rutaPorId("portugues").id).toBe("portugues");
    expect(rutaPorId("inventada")).toBe(RUTAS[0]);
  });

  it("toda etapa pertenece a una ruta existente", () => {
    for (const s of STAGES) expect(RUTAS.some((r) => r.id === s.rutaId)).toBe(true);
  });

  it("cada ruta tiene sus etapas en orden, y los totales cuadran con ellas", () => {
    for (const r of RUTAS) {
      const et = etapasDeRuta(r.id);
      expect(et.length).toBe(r.etapas);
      expect(et.map((s) => s.orden)).toEqual(et.map((_, i) => i + 1));
      const km = et.reduce((a, s) => a + s.km, 0);
      expect(Math.abs(km - r.km)).toBeLessThan(1);
      // Cada etapa empieza donde acabó la anterior.
      for (let i = 1; i < et.length; i++) expect(et[i].from).toBe(et[i - 1].to);
    }
  });
});

describe("diasEstimados", () => {
  it("redondea hacia arriba", () => {
    expect(diasEstimados("moderado", 23)).toBe(1);
    expect(diasEstimados("moderado", 24)).toBe(2);
  });

  it("más rápido nunca tarda más", () => {
    expect(diasEstimados("rapido")).toBeLessThanOrEqual(diasEstimados("moderado"));
    expect(diasEstimados("moderado")).toBeLessThanOrEqual(diasEstimados("tranquilo"));
  });
});

describe("formatos", () => {
  it("números a la española", () => {
    expect(formatNum(45.7)).toBe("45,7");
    expect(formatNum(21.94)).toBe("21,9");
    expect(formatNum(1000, 0)).toBe("1000");
    expect(formatNum(12000, 0)).toBe("12.000");
  });
  it("km que da tiempo a hacer", () => {
    expect(kmEnDias("moderado", 20)).toBe(460);
  });
});
