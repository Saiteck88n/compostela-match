import { describe, expect, it } from "vitest";
import { claseTiempo, consejoTiempo, leerPrevision, urlPrevision } from "./tiempo";

describe("tiempo de la etapa", () => {
  it("agrupa los códigos de la OMM", () => {
    expect(claseTiempo(0)).toBe("sol");
    expect(claseTiempo(3)).toBe("nubes");
    expect(claseTiempo(45)).toBe("niebla");
    expect(claseTiempo(61)).toBe("lluvia");
    expect(claseTiempo(73)).toBe("nieve");
    expect(claseTiempo(95)).toBe("tormenta");
  });

  it("lee la previsión de Open-Meteo", () => {
    const t = leerPrevision({
      daily: { weather_code: [61], temperature_2m_max: [14.6], temperature_2m_min: [7.2], precipitation_probability_max: [80] },
    });
    expect(t).toEqual({ clase: "lluvia", max: 15, min: 7, lluvia: 80 });
    expect(leerPrevision({})).toBeNull();
  });

  it("da consejos según el tiempo", () => {
    expect(consejoTiempo({ clase: "lluvia", max: 15, min: 7, lluvia: 80 })).toMatch(/chubasquero/);
    expect(consejoTiempo({ clase: "sol", max: 33, min: 18, lluvia: 0 })).toMatch(/calor/);
    expect(consejoTiempo({ clase: "sol", max: 20, min: 10, lluvia: 0 })).toBeNull();
  });

  it("solo manda las coordenadas de la etapa", () => {
    const u = new URL(urlPrevision(42.6714, -8.2186));
    expect(u.hostname).toBe("api.open-meteo.com");
    expect(u.searchParams.get("latitude")).toBe("42.6714");
  });
});
