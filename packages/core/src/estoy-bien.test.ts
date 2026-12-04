import { describe, expect, it } from "vitest";
import { textoEstoyBien } from "./estoy-bien";

describe("estoy bien", () => {
  const etapa = { orden: 5, from: "Pamplona", to: "Puente la Reina", km: 23.8 };
  it("dice la etapa, nunca una posición", () => {
    const t = textoEstoyBien(etapa);
    expect(t).toContain("Pamplona → Puente la Reina");
    expect(t).toContain("24 km");
    expect(t).not.toMatch(/\d+\.\d{3,}/);
  });
  it("al llegar, lo dice", () => {
    expect(textoEstoyBien(etapa, true)).toContain("ya he llegado a Puente la Reina");
  });
  it("sin etapa, un mensaje corto", () => {
    expect(textoEstoyBien(null)).toBe("Estoy bien. ¡Buen Camino!");
  });
});
