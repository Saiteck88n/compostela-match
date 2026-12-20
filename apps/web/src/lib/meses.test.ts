import { describe, expect, it } from "vitest";
import { MESES, llegadaAproximada, lunesDelMes, nombreMes, temporada } from "./meses";

describe("páginas por mes", () => {
  it("publica de marzo a octubre de 2027", () => {
    expect(MESES[0]).toBe("2027-03");
    expect(MESES.at(-1)).toBe("2027-10");
  });
  it("da los lunes del mes", () => {
    expect(lunesDelMes("2027-06")).toEqual(["2027-06-07", "2027-06-14", "2027-06-21", "2027-06-28"]);
  });
  it("calcula la llegada a ritmo moderado (23 km/día)", () => {
    // 230 km → 10 días: sale el 7 y llega el 16.
    expect(llegadaAproximada("2027-06-07", 230)).toBe("2027-06-16");
  });
  it("nombra el mes en el idioma", () => {
    expect(nombreMes("es", "2027-06")).toMatch(/junio/);
    expect(nombreMes("en", "2027-06")).toMatch(/June/);
  });
  it("marca la temporada", () => {
    expect(temporada("2027-03")).toBe("baja");
    expect(temporada("2027-08")).toBe("alta");
    expect(temporada("2027-10")).toBe("media");
  });
});
