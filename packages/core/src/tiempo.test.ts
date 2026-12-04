import { describe, expect, it } from "vitest";
import { claseSimbolo, consejoTiempo, leerPrevision, urlPrevision } from "./tiempo";

/** Una hora de la previsión de MET Norway. */
function hora(time: string, temp: number, simbolo: string, prob?: number) {
  return {
    time,
    data: {
      instant: { details: { air_temperature: temp } },
      next_1_hours: { summary: { symbol_code: simbolo }, details: prob === undefined ? {} : { probability_of_precipitation: prob } },
    },
  };
}

describe("tiempo de la etapa", () => {
  it("agrupa los símbolos de MET Norway", () => {
    expect(claseSimbolo("clearsky_day")).toBe("sol");
    expect(claseSimbolo("fair_night")).toBe("sol");
    expect(claseSimbolo("partlycloudy_day")).toBe("nubes");
    expect(claseSimbolo("fog")).toBe("niebla");
    expect(claseSimbolo("lightrainshowers_day")).toBe("lluvia");
    expect(claseSimbolo("heavysleet")).toBe("nieve");
    expect(claseSimbolo("rainandthunder")).toBe("tormenta");
  });

  it("resume las horas de hoy en un día", () => {
    // 4/12 en invierno: Madrid = UTC+1. 8 h local = 07:00Z.
    const json = {
      properties: {
        timeseries: [
          hora("2026-12-04T05:00:00Z", 2, "clearsky_night"), // 6 h: fuera del día de caminar
          hora("2026-12-04T08:00:00Z", 7.2, "rain", 80),
          hora("2026-12-04T11:00:00Z", 14.6, "lightrain", 60),
          hora("2026-12-04T14:00:00Z", 12, "cloudy", 20),
          hora("2026-12-05T09:00:00Z", 20, "clearsky_day"), // mañana
        ],
      },
    };
    expect(leerPrevision(json, new Date("2026-12-04T07:30:00Z"))).toEqual({ clase: "lluvia", max: 15, min: 7, lluvia: 80 });
    expect(leerPrevision({})).toBeNull();
  });

  it("si ya no quedan horas de día, usa las que queden de hoy; si no hay ninguna, nada", () => {
    const json = { properties: { timeseries: [hora("2026-12-04T21:00:00Z", 5, "fair_night")] } };
    expect(leerPrevision(json, new Date("2026-12-04T21:00:00Z"))).toEqual({ clase: "sol", max: 5, min: 5, lluvia: null });
    expect(leerPrevision(json, new Date("2026-12-05T10:00:00Z"))).toBeNull();
  });

  it("da consejos según el tiempo", () => {
    expect(consejoTiempo({ clase: "lluvia", max: 15, min: 7, lluvia: 80 })).toMatch(/chubasquero/);
    expect(consejoTiempo({ clase: "sol", max: 33, min: 18, lluvia: 0 })).toMatch(/calor/);
    expect(consejoTiempo({ clase: "sol", max: 20, min: 10, lluvia: 0 })).toBeNull();
  });

  it("solo manda las coordenadas de la etapa, con 4 decimales", () => {
    const u = new URL(urlPrevision(42.671444, -8.2186));
    expect(u.hostname).toBe("api.met.no");
    expect(u.searchParams.get("lat")).toBe("42.6714");
    expect([...u.searchParams.keys()]).toEqual(["lat", "lon"]);
  });
});
