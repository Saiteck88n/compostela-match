import { describe, expect, it } from "vitest";
import { comparativa, dias, ultimosCien } from "./planificar";

describe("planificar", () => {
  it("cuenta los días", () => {
    expect(dias(100, 20)).toBe(5);
    expect(dias(101, 20)).toBe(6);
  });
  it("compara todas las rutas con etapas", () => {
    const filas = comparativa();
    expect(filas.length).toBeGreaterThan(5);
    for (const f of filas) expect(f.a20, f.ruta.id).toBeGreaterThanOrEqual(f.a25);
  });
  it("los últimos 100 km acaban en Santiago y no se pasan de una etapa", () => {
    const frances = ultimosCien().find((u) => u.ruta.id === "frances")!;
    expect(frances.etapas[0].from).toContain("Sarria");
    for (const u of ultimosCien()) {
      expect(u.km).toBeGreaterThanOrEqual(100);
      expect(u.km - u.etapas[0].km).toBeLessThan(100);
      expect(u.etapas[u.etapas.length - 1].to).toMatch(/^Santiago/);
    }
  });
});
