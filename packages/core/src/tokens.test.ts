import { describe, expect, it } from "vitest";
import { PALETAS, temaDesde } from "./tokens";

describe("temas", () => {
  it("por defecto es «flecha»; «clasico» solo si se pide", () => {
    expect(temaDesde(undefined)).toBe("flecha");
    expect(temaDesde("")).toBe("flecha");
    expect(temaDesde("otro")).toBe("flecha");
    expect(temaDesde("clasico")).toBe("clasico");
  });
  it("los dos temas tienen las mismas claves y colores válidos", () => {
    const claves = Object.keys(PALETAS.clasico).sort();
    expect(Object.keys(PALETAS.flecha).sort()).toEqual(claves);
    for (const p of Object.values(PALETAS)) for (const v of Object.values(p)) expect(v).toMatch(/^#[0-9A-F]{6}$/i);
  });
  it("el clásico conserva el azul y amarillo de las señales", () => {
    expect(PALETAS.clasico.sky).toBe("#003399");
    expect(PALETAS.clasico.gold).toBe("#FFCC00");
  });
});
