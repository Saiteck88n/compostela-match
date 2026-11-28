import { PERFIL_VACIO } from "@compostela/core";
import { describe, expect, it } from "vitest";
import { parsearPerfil } from "./perfil-guardado";

describe("parsearPerfil", () => {
  it("sin datos es usuario nuevo", () => {
    expect(parsearPerfil(null)).toBeNull();
    expect(parsearPerfil("")).toBeNull();
  });

  it("JSON corrupto o con forma rara es usuario nuevo", () => {
    expect(parsearPerfil("{roto")).toBeNull();
    expect(parsearPerfil("null")).toBeNull();
    expect(parsearPerfil("42")).toBeNull();
    expect(parsearPerfil("[1,2]")).toBeNull();
  });

  it("completa con valores por defecto los campos que falten", () => {
    const p = parsearPerfil(JSON.stringify({ usuario: "ana" }));
    expect(p?.usuario).toBe("ana");
    expect(p?.rutaId).toBe(PERFIL_VACIO.rutaId);
    expect(p?.idiomas).toEqual(PERFIL_VACIO.idiomas);
  });
});
