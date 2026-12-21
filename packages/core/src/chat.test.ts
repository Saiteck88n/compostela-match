import { describe, expect, it } from "vitest";
import { etiquetaDia, rotuloDia } from "./chat";

const en = (a: number, m: number, d: number, h = 12, min = 0) => ({ creado_en: new Date(a, m - 1, d, h, min).toISOString() });
const ahora = new Date(2026, 11, 21, 0, 10);

describe("días en los chats", () => {
  it("dice hoy y ayer por el calendario, no por horas transcurridas", () => {
    expect(etiquetaDia(en(2026, 12, 21, 0, 5).creado_en, ahora)).toBe("Hoy");
    expect(etiquetaDia(en(2026, 12, 20, 23, 55).creado_en, ahora)).toBe("Ayer");
  });
  it("pone la fecha en días anteriores, con el año solo si es otro", () => {
    const este = etiquetaDia(en(2026, 12, 16).creado_en, ahora);
    expect(este).toMatch(/^Miércoles.*16 de diciembre$/);
    expect(etiquetaDia(en(2025, 12, 31).creado_en, ahora)).toContain("2025");
  });
  it("rotula solo el primer mensaje de cada día (lista del más nuevo al más antiguo)", () => {
    const m = [en(2026, 12, 21, 0, 8), en(2026, 12, 21, 0, 1), en(2026, 12, 20, 23, 59), en(2026, 12, 20, 9), en(2026, 12, 16)];
    const r = m.map((_, i) => rotuloDia(m, i, ahora));
    expect(r.slice(0, 4)).toEqual([null, "Hoy", null, "Ayer"]);
    expect(r[4]).toContain("16");
  });
  it("no falla con una fecha que no es válida", () => {
    expect(etiquetaDia("x", ahora)).toBe("");
  });
});
