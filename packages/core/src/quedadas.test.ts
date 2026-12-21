import { describe, expect, it } from "vitest";
import { cuandoQuedada, diasParaQuedar, leerHora, quedadaVigente, textoCuando } from "./quedadas";

describe("quedadas", () => {
  it("ofrece 7 días empezando por hoy y mañana", () => {
    const dias = diasParaQuedar(new Date(2026, 11, 3, 15, 0));
    expect(dias).toHaveLength(7);
    expect(dias[0].etiqueta).toBe("Hoy");
    expect(dias[1].etiqueta).toBe("Mañana");
    expect(dias[2].fecha.getDate()).toBe(5);
  });
  it("entiende horas escritas de varias formas", () => {
    expect(leerHora("7")).toEqual([7, 0]);
    expect(leerHora("07:30")).toEqual([7, 30]);
    expect(leerHora("19.15")).toEqual([19, 15]);
    expect(leerHora("25:00")).toBeNull();
    expect(leerHora("siete")).toBeNull();
  });
  it("junta día y hora", () => {
    const c = cuandoQuedada(new Date(2026, 11, 4), "7:30");
    expect(c?.getHours()).toBe(7);
    expect(c?.getMinutes()).toBe(30);
    expect(c?.getDate()).toBe(4);
    expect(cuandoQuedada(new Date(2026, 11, 4), "x")).toBeNull();
  });
  it("muestra la fecha con la hora", () => {
    expect(textoCuando(new Date(2026, 11, 4, 7, 30).toISOString())).toContain("07:30");
  });
  it("desaparece 1 hora después de la hora prevista", () => {
    const q = { cuando: new Date(2026, 11, 4, 7, 30).toISOString() };
    expect(quedadaVigente(q, new Date(2026, 11, 4, 7, 0))).toBe(true);
    expect(quedadaVigente(q, new Date(2026, 11, 4, 8, 29))).toBe(true);
    expect(quedadaVigente(q, new Date(2026, 11, 4, 8, 31))).toBe(false);
  });
});
