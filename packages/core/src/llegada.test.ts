import { describe, expect, it } from "vitest";
import { cifrasCamino, mostrarResumenCamino, resumenCamino, textoCompartirCamino } from "./llegada";
import type { Stage } from "./types";

const etapa = (orden: number, km: number, to: string): Stage =>
  ({ id: orden, rutaId: "x", from: "A", to, km, terrain: "", pois: [], orden, lat: null, lon: null }) as Stage;
const etapas = [etapa(1, 20, "Uno"), etapa(2, 25.4, "Dos"), etapa(3, 22, "Santiago de Compostela")];

describe("resumen del Camino", () => {
  it("al sellar la última etapa, está completo", () => {
    const r = resumenCamino({ etapas, desde: 1, sellos: [1, 2, 3], fechaInicio: "2026-06-01", diasViaje: 5, hoy: "2026-06-03" });
    expect(r).toEqual({ selladas: 3, total: 3, km: 67, dias: 3, llegada: "Santiago de Compostela", completo: true, terminado: false });
    expect(mostrarResumenCamino(r)).toBe(true);
    expect(textoCompartirCamino(r, "Camino Francés")).toContain("Santiago de Compostela");
  });

  it("solo cuenta desde tu etapa de salida", () => {
    const r = resumenCamino({ etapas, desde: 2, sellos: [1, 2], fechaInicio: "2026-06-01", diasViaje: 5, hoy: "2026-06-02" });
    expect(r.selladas).toBe(1);
    expect(r.total).toBe(2);
    expect(r.completo).toBe(false);
    expect(mostrarResumenCamino(r)).toBe(false);
  });

  it("al acabar el viaje con algún sello, también se enseña; los días no pasan del viaje", () => {
    const r = resumenCamino({ etapas, desde: 1, sellos: [1], fechaInicio: "2026-06-01", diasViaje: 5, hoy: "2026-07-01" });
    expect(r.terminado).toBe(true);
    expect(r.dias).toBe(6);
    expect(mostrarResumenCamino(r)).toBe(true);
    expect(mostrarResumenCamino({ ...r, selladas: 0 })).toBe(false);
  });

  it("sin fecha de salida no hay días", () => {
    expect(resumenCamino({ etapas, desde: 1, sellos: [], fechaInicio: "", diasViaje: 5, hoy: "2026-06-01" }).dias).toBe(0);
  });
});

describe("Caminos guardados", () => {
  it("suma las etapas selladas de aquel viaje", () => {
    const c = { id: 1, ruta_id: "x", desde: 1, fecha_inicio: "2026-06-01", dias: 5, etapas: [1, 2] };
    expect(cifrasCamino(c, etapas)).toEqual({ selladas: 2, km: 45 });
  });
});
