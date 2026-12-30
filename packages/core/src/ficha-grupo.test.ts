import { describe, expect, it } from "vitest";
import { fichaGrupoValida } from "./comunidad";

const ficha = { nombre: "Los del alba", descripcion: "", plazas: 4, privado: false, inicio: "", fin: "" };

describe("ficha del grupo", () => {
  it("acepta de 2 a 10 plazas", () => {
    expect(fichaGrupoValida(ficha, 1)).toBe(true);
    expect(fichaGrupoValida({ ...ficha, plazas: 1 }, 1)).toBe(false);
    expect(fichaGrupoValida({ ...ficha, plazas: 11 }, 1)).toBe(false);
  });

  it("no deja menos plazas que integrantes", () => {
    expect(fichaGrupoValida(ficha, 4)).toBe(true);
    expect(fichaGrupoValida(ficha, 5)).toBe(false);
  });

  it("pide un nombre y limita la descripción", () => {
    expect(fichaGrupoValida({ ...ficha, nombre: "   " }, 1)).toBe(false);
    expect(fichaGrupoValida({ ...ficha, descripcion: "a".repeat(241) }, 1)).toBe(false);
  });
});
