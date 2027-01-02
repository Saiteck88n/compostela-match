import { describe, expect, it } from "vitest";
import {
  EDAD_MINIMA,
  GENEROS,
  IDIOMAS,
  MOTIVOS,
  PARADAS,
  PARADAS_LABEL,
  PERFIL_VACIO,
} from "./catalogos";
import type { PerfilUsuario } from "./types";
import {
  limpiarUsuario,
  viajeEnCurso,
  DIAS_MAX,
  DIAS_MIN,
  diasMasDe20,
  MAX_USUARIO,
  NUEVO_GRUPO_VACIO,
  PASOS,
  puedeEmpezarHoy,
  edadDesde,
  enumerar,
  edadValida,
  nacimientoMaximo,
  faltasPaso,
  grupoValido,
  hoyISO,
  normalizarPerfil,
  perfilCompleto,
} from "./validacion";

const completo: PerfilUsuario = {
  ...PERFIL_VACIO,
  usuario: "ana_camino",
  fechaNacimiento: "1990-05-12",
  foto: "data:image/jpeg;base64,xx",
  fechaInicio: "2026-09-12",
  descripcion: "Salgo temprano y me gusta parar a comer.",
  paradas: ["comer"],
};

describe("reglas del perfil", () => {
  it("la edad mínima es 18 y el perfil vacío pide la fecha de nacimiento", () => {
    expect(EDAD_MINIMA).toBe(18);
    expect(faltasPaso(0, PERFIL_VACIO)).toContain("tu fecha de nacimiento");
  });

  it("calcula la edad a partir de la fecha de nacimiento", () => {
    const hoy = new Date(2026, 10, 28); // 28/11/2026
    expect(edadDesde("2008-11-28", hoy)).toBe(18);
    expect(edadDesde("2008-11-29", hoy)).toBe(17);
    expect(edadDesde("1990-02-30", hoy)).toBeNaN();
    expect(edadDesde("no", hoy)).toBeNaN();
    expect(nacimientoMaximo(hoy)).toBe("2008-11-28");
  });

  it("rechaza menores, decimales y valores absurdos", () => {
    expect(edadValida(17)).toBe(false);
    expect(edadValida(18)).toBe(true);
    expect(edadValida(18.5)).toBe(false);
    expect(edadValida(100)).toBe(false);
    expect(edadValida(Number.NaN)).toBe(false);
  });

  it("los catálogos no tienen claves repetidas", () => {
    for (const cat of [GENEROS, IDIOMAS, MOTIVOS]) {
      const ks = cat.map((c) => c.k);
      expect(new Set(ks).size).toBe(ks.length);
    }
  });

  it("toda parada tiene etiqueta", () => {
    for (const p of PARADAS) expect(PARADAS_LABEL[p]).toBeTruthy();
  });
});

describe("faltasPaso", () => {
  it("un perfil completo no tiene faltas en ningún paso", () => {
    PASOS.forEach((_, i) => expect(faltasPaso(i, completo)).toEqual([]));
    expect(perfilCompleto(completo)).toBe(true);
  });

  it("el perfil vacío no pasa del primer paso", () => {
    const f = faltasPaso(0, PERFIL_VACIO);
    expect(f).toContain("una foto");
    expect(f).toContain("un nombre de usuario");
    expect(perfilCompleto(PERFIL_VACIO)).toBe(false);
  });

  it("cada paso pide lo suyo", () => {
    expect(faltasPaso(0, { ...completo, fechaNacimiento: "2015-01-01" })[0]).toMatch(/mayores de 18/);
    expect(faltasPaso(0, { ...completo, idiomas: [] })).toEqual(["al menos un idioma"]);
    expect(faltasPaso(1, { ...completo, fechaInicio: "" })).toEqual([]);
    // La descripción y las paradas son opcionales.
    expect(faltasPaso(2, { ...completo, descripcion: "" })).toHaveLength(0);
    expect(faltasPaso(3, { ...completo, paradas: [] })).toHaveLength(0);
  });

  it("el nombre solo admite lo que acepta la base de datos", () => {
    expect(faltasPaso(0, { ...completo, usuario: "José Luis" })).toEqual([]);
    expect(faltasPaso(0, { ...completo, usuario: "  Ana   del Camino " })).toEqual([]);
    expect(faltasPaso(0, { ...completo, usuario: "peña" })).toEqual([]);
    expect(faltasPaso(0, { ...completo, usuario: "ana_camino.88-x" })).toEqual([]);
    expect(faltasPaso(0, { ...completo, usuario: "ana😀" })[0]).toMatch(/letras, números, espacios/);
    expect(faltasPaso(0, { ...completo, usuario: "ana/camino" })[0]).toMatch(/letras, números, espacios/);
    expect(faltasPaso(0, { ...completo, usuario: "x".repeat(25) })[0]).toMatch(/24 caracteres/);
  });

  it("limpia el nombre como lo guarda la base de datos", () => {
    expect(limpiarUsuario("  José \t  Luis ")).toBe("José Luis");
    // "é" escrita como e + tilde combinada pasa a un solo carácter.
    expect(limpiarUsuario("Jose\u0301")).toBe("José");
  });

  it("los espacios no cuentan como nombre", () => {
    expect(faltasPaso(0, { ...completo, usuario: "    " })).toContain("un nombre de usuario");
  });
});

describe("enumerar", () => {
  it("une con comas y la última con y", () => {
    expect(enumerar([])).toBe("");
    expect(enumerar(["a"])).toBe("a");
    expect(enumerar(["a", "b"])).toBe("a y b");
    expect(enumerar(["a", "b", "c"])).toBe("a, b y c");
  });
});

describe("normalizarPerfil", () => {
  it("recorta espacios, longitudes y días fuera de rango", () => {
    const n = normalizarPerfil({
      ...completo,
      usuario: `  ${"x".repeat(40)}  `,
      origen: "  Lugo ",
      dias: 200,
    });
    expect(n.usuario).toHaveLength(MAX_USUARIO);
    expect(n.origen).toBe("Lugo");
    expect(n.dias).toBe(DIAS_MAX);
    expect(normalizarPerfil({ ...completo, dias: 0 }).dias).toBe(DIAS_MIN);
  });
});

describe("grupos", () => {
  it("exige nombre y plazas dentro de rango", () => {
    expect(grupoValido(NUEVO_GRUPO_VACIO)).toBe(false);
    expect(grupoValido({ ...NUEVO_GRUPO_VACIO, nombre: "Meseta" })).toBe(true);
    expect(grupoValido({ ...NUEVO_GRUPO_VACIO, nombre: "Meseta", plazas: 1 })).toBe(false);
    expect(grupoValido({ ...NUEVO_GRUPO_VACIO, nombre: "Meseta", plazas: 11 })).toBe(false);
  });
});

describe("hoyISO", () => {
  it("usa la fecha local con ceros a la izquierda", () => {
    expect(hoyISO(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("viajeEnCurso", () => {
  it("solo entre la salida y el final del viaje", () => {
    expect(viajeEnCurso("2026-09-10", 20, "2026-09-09")).toBe(false);
    expect(viajeEnCurso("2026-09-10", 20, "2026-09-10")).toBe(true);
    expect(viajeEnCurso("2026-09-10", 20, "2026-09-30")).toBe(true);
    expect(viajeEnCurso("2026-09-10", 20, "2026-10-01")).toBe(false);
    expect(viajeEnCurso("", 20, "2026-09-10")).toBe(false);
  });
});

describe("puedeEmpezarHoy", () => {
  it("sin fecha o antes de salir; con el viaje en curso o terminado, no", () => {
    expect(puedeEmpezarHoy("", "2026-09-10")).toBe(true);
    expect(puedeEmpezarHoy("2026-09-12", "2026-09-10")).toBe(true);
    expect(puedeEmpezarHoy("2026-09-10", "2026-09-10")).toBe(false);
    expect(puedeEmpezarHoy("2026-09-01", "2026-09-10")).toBe(false);
  });
});

describe("diasMasDe20", () => {
  it("usa lo que tardas en la ruta, entre 21 y 45", () => {
    expect(diasMasDe20(33)).toBe(33);
    expect(diasMasDe20(10)).toBe(21);
    expect(diasMasDe20(60)).toBe(45);
  });
});
