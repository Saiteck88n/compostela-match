import { describe, expect, it } from "vitest";
import { RUTAS } from "./data";
import { distanciaKm, enlaceGoogleMaps, etapaAlcanzada, puntoMasCercano, puntosDeRuta, rutaDentroDe, type PuntoRuta } from "./geo";

const puntos: PuntoRuta[] = [
  { orden: 0, nombre: "Saint-Jean-Pied-de-Port", lat: 43.1636, lon: -1.2377 },
  { orden: 1, nombre: "Roncesvalles", lat: 43.0092, lon: -1.3195 },
  { orden: 2, nombre: "Zubiri", lat: 42.9306, lon: -1.5036 },
];

describe("geo", () => {
  it("calcula distancias razonables", () => {
    const km = distanciaKm(43.1636, -1.2377, 43.0092, -1.3195);
    expect(km).toBeGreaterThan(17);
    expect(km).toBeLessThan(20);
  });
  it("encuentra el punto más cercano", () => {
    expect(puntoMasCercano(puntos, 42.95, -1.48)?.punto.nombre).toBe("Zubiri");
    expect(puntoMasCercano([], 0, 0)).toBeNull();
  });
  it("arma un enlace de Google Maps a pie", () => {
    const url = enlaceGoogleMaps(puntos[0], puntos[1]);
    expect(url).toContain("https://www.google.com/maps/dir/?api=1");
    expect(url).toContain("travelmode=walking");
  });
});

describe("puntosDeRuta", () => {
  it("todas las rutas tienen recorrido con salida en su origen", () => {
    for (const r of RUTAS) {
      const p = puntosDeRuta(r.id);
      expect(p.length).toBeGreaterThan(4);
      expect(p[0].orden).toBe(0);
    }
  });
  it("las etapas consecutivas están a una distancia coherente con sus km", () => {
    for (const r of RUTAS) {
      const p = puntosDeRuta(r.id);
      for (let i = 1; i < p.length; i++) {
        // En línea recta nunca más de 60 km entre finales de etapa seguidos.
        expect(distanciaKm(p[i - 1].lat, p[i - 1].lon, p[i].lat, p[i].lon)).toBeLessThan(60);
      }
    }
  });
});

describe("etapaAlcanzada", () => {
  const puntos: PuntoRuta[] = [
    { orden: 0, nombre: "Roncesvalles", lat: 43.0092, lon: -1.3194 },
    { orden: 1, nombre: "Zubiri", lat: 42.9306, lon: -1.5036 },
  ];
  it("da la etapa si estás a menos de 1 km de su final", () => {
    expect(etapaAlcanzada(puntos, 42.931, -1.505)?.orden).toBe(1);
  });
  it("no la da si estás lejos", () => {
    expect(etapaAlcanzada(puntos, 42.97, -1.42)).toBeNull();
  });
  it("la salida de la ruta no cuenta como etapa", () => {
    expect(etapaAlcanzada(puntos, 43.0092, -1.3194)).toBeNull();
  });
});

describe("rutaDentroDe", () => {
  const norteEspana = { oeste: -10, sur: 36.9, este: 3.4, norte: 43.9 };
  it("todas las rutas del catálogo caben en el recorte del norte de España y Portugal", () => {
    for (const r of RUTAS) expect(rutaDentroDe(norteEspana, puntosDeRuta(r.id)), r.id).toBe(true);
  });
  it("si un punto se sale, no cabe", () => {
    expect(rutaDentroDe({ oeste: -9, sur: 42, este: -8, norte: 43 }, puntosDeRuta("frances"))).toBe(false);
  });
  it("sin puntos, no", () => {
    expect(rutaDentroDe(norteEspana, [])).toBe(false);
  });
});
