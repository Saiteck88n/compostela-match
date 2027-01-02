import { describe, expect, it } from "vitest";
import { RUTAS, diasEstimados, etapasDeRuta } from "./data";
import { puntosDeRuta } from "./geo";
import { lugaresDeRuta } from "./guia";
import {
  compostela,
  kmDesde,
  llegadaFinal,
  misEtapas,
  nombreEtapa,
  opcionesSalida,
  pueblosDePaso,
  puntosDesde,
  rotuloPunto,
  rutaYSalida,
  tramosDeCamino,
} from "./mi-camino";

const SARRIA = 29;
const PONFERRADA = 25;

describe("llegadaFinal", () => {
  it("solo la última etapa es haber llegado", () => {
    expect(llegadaFinal("frances", 33)).toBe("Santiago de Compostela");
    expect(llegadaFinal("frances", 32)).toBeNull();
    expect(llegadaFinal("frances", null)).toBeNull();
  });
});

describe("tu Camino empieza en tu etapa 1", () => {
  it("desde Sarria, la primera etapa es la 1 y no salen las anteriores", () => {
    const mias = tramosDeCamino(misEtapas("frances", SARRIA), "pie", "moderado");
    expect(mias).toHaveLength(5);
    expect(mias[0]).toMatchObject({ numero: 1, orden: SARRIA, from: "Sarria" });
    expect(mias[4]).toMatchObject({ numero: 5, orden: 33 });
    expect(nombreEtapa("frances", SARRIA, SARRIA)).toBe("Etapa 1: Sarria → Portomarín");
  });
  it("la etapa de otra persona, o una de antes de tu salida, va sin número", () => {
    expect(nombreEtapa("frances", SARRIA)).toBe("Sarria → Portomarín");
    expect(nombreEtapa("frances", 3, SARRIA)).not.toContain("Etapa");
  });
  it("el mapa empieza en tu pueblo de salida", () => {
    const p = puntosDesde(puntosDeRuta("frances"), SARRIA);
    expect(p[0].nombre).toBe("Sarria");
    expect(rotuloPunto(p[0], SARRIA, "pie")).toBe("Salida: Sarria");
    expect(rotuloPunto(p[1], SARRIA, "pie")).toBe("Etapa 1: Portomarín");
    expect(rotuloPunto(p[1], SARRIA, "bici")).toBe("Portomarín");
    expect(puntosDesde(puntosDeRuta("frances"), 1)).toHaveLength(34);
  });
  it("cualquier salida de cualquier ruta deja un mapa y unas etapas", () => {
    for (const r of RUTAS)
      for (const e of etapasDeRuta(r.id)) {
        expect(puntosDesde(puntosDeRuta(r.id), e.orden).length, `${r.id} ${e.from}`).toBeGreaterThan(1);
        expect(misEtapas(r.id, e.orden)[0].from).toBe(e.from);
      }
  });
  it("con una salida que no existe enseña la ruta entera", () => {
    expect(misEtapas("ingles", 40)).toHaveLength(5);
  });
  it("la guía solo enseña lo que hay desde tu salida", () => {
    const todos = lugaresDeRuta("frances");
    const mios = lugaresDeRuta("frances", SARRIA);
    expect(mios.length).toBeGreaterThan(0);
    expect(mios.length).toBeLessThan(todos.length);
    expect(Math.max(...mios.map((x) => x.etapa ?? 0))).toBeLessThanOrEqual(5);
  });
  it("km y nombres para elegir salida", () => {
    expect(kmDesde("frances", 1)).toBe(764);
    expect(kmDesde("frances", SARRIA)).toBe(114);
    expect(opcionesSalida("frances")[SARRIA - 1]).toEqual({ valor: SARRIA, etiqueta: "Sarria · 114 km" });
    expect(rutaYSalida("frances", SARRIA)).toBe("Camino Francés · desde Sarria");
    expect(rutaYSalida("frances", null)).toBe("Camino Francés");
  });
});

describe("en bici", () => {
  it("junta etapas por días sin perder ninguna, en todas las rutas y ritmos", () => {
    for (const r of RUTAS)
      for (const ritmo of ["tranquilo", "moderado", "rapido"] as const) {
        const etapas = etapasDeRuta(r.id);
        const dias = tramosDeCamino(etapas, "bici", ritmo);
        expect(dias.flatMap((d) => d.etapas.map((e) => e.orden))).toEqual(etapas.map((e) => e.orden));
        expect(dias.length).toBeLessThan(etapas.length);
        // El servidor sella de golpe hasta 6 etapas seguidas.
        expect(Math.max(...dias.map((d) => d.etapas.length)), `${r.id} ${ritmo}`).toBeLessThanOrEqual(6);
      }
  });
  it("cada día sale de donde acabó el anterior", () => {
    const dias = tramosDeCamino(misEtapas("frances", PONFERRADA), "bici", "tranquilo");
    expect(dias[0]).toMatchObject({ from: "Ponferrada", to: "O Cebreiro", numero: 1 });
    expect(pueblosDePaso(dias[0])).toEqual(["Villafranca del Bierzo"]);
    for (let i = 1; i < dias.length; i++) expect(dias[i].from).toBe(dias[i - 1].to);
  });
  it("tarda menos días que a pie", () => {
    expect(diasEstimados("moderado", 200, "bici")).toBe(4);
    expect(diasEstimados("moderado", 200)).toBe(9);
  });
});

describe("mínimo para la Compostela", () => {
  it("a pie, desde Sarria llega; en bici, no, y propone otra salida", () => {
    expect(compostela("frances", SARRIA, "pie")?.estado).toBe("llega");
    const bici = compostela("frances", SARRIA, "bici");
    expect(bici).toMatchObject({ estado: "corta", km: 114, minimo: 200, sugerida: { pueblo: "Foncebadón" } });
  });
  it("si va muy justo lo dice, porque cada guía mide distinto", () => {
    expect(compostela("frances", PONFERRADA, "bici")?.estado).toBe("justo");
    expect(compostela("primitivo", 10, "pie")).toMatchObject({ estado: "justo", desde: "Lugo", km: 99 });
  });
  it("una ruta más corta que el mínimo no propone nada", () => {
    expect(compostela("ingles", 1, "bici")).toMatchObject({ estado: "corta", sugerida: null });
  });
  it("Finisterre no acaba en Santiago", () => {
    expect(compostela("finisterre", 1, "pie")).toBeNull();
  });
});
