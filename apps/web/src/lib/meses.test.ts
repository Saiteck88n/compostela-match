import { describe, expect, it } from "vitest";
import { calorDeRuta, tiempoDeRuta } from "./clima";
import { rutasConEtapas } from "./caminos";
import { MESES, idiomasIndexables, llegadaAproximada, lunesDelMes, nombreMes, temporada } from "./meses";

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
    expect(temporada("frances", "2027-03")).toBe("baja");
    expect(temporada("frances", "2027-08")).toBe("alta");
    expect(temporada("frances", "2027-10")).toBe("media");
    expect(temporada("plata", "2027-07")).toBe("tranquila");
  });
  it("da el tiempo normal de todas las rutas", () => {
    for (const { ruta } of rutasConEtapas()) for (const m of MESES) expect(tiempoDeRuta(ruta.id, m).length, ruta.id).toBeGreaterThan(0);
    expect(tiempoDeRuta("plata", "2027-07")[0]).toEqual({ lugar: "Sevilla", maxima: 36, minima: 20.3, lluvia: 0.2 });
  });
  it("avisa del calor donde lo hace", () => {
    expect(calorDeRuta("plata", "2027-07")?.nivel).toBe("extremo");
    expect(calorDeRuta("plata", "2027-08")?.nivel).toBe("extremo");
    expect(calorDeRuta("plata", "2027-06")?.nivel).toBe("calor");
    expect(calorDeRuta("plata", "2027-04")).toBeNull();
    expect(calorDeRuta("norte", "2027-08")).toBeNull();
  });
  it("ofrece a los buscadores solo algunos meses", () => {
    expect(idiomasIndexables("plata")).toEqual(["es", "en"]);
    expect(idiomasIndexables("norte")).toEqual([]);
  });
});
