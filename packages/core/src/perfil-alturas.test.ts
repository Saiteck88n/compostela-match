import { describe, expect, it } from "vitest";
import { STAGES } from "./etapas";
import { alturaEn, escalaAlturas, perfilAlturas } from "./perfil-alturas";
import { PERFILES } from "./perfiles-datos";

const de = (ruta: string) => STAGES.filter((e) => e.rutaId === ruta);

describe("perfil de alturas", () => {
  it("cada perfil es de una etapa que existe y tiene alturas posibles", () => {
    for (const [ruta, etapas] of Object.entries(PERFILES))
      for (const [orden, [sube, baja, alturas]] of Object.entries(etapas)) {
        const donde = `${ruta} ${orden}`;
        expect(STAGES.some((e) => e.rutaId === ruta && e.orden === Number(orden)), donde).toBe(true);
        expect(alturas.length, donde).toBe(61);
        expect(Math.min(...alturas), donde).toBeGreaterThanOrEqual(0);
        expect(Math.max(...alturas), donde).toBeLessThan(1600);
        // Lo que sube menos lo que baja es la diferencia entre los dos pueblos (con el redondeo).
        expect(Math.abs(sube - baja - (alturas[60] - alturas[0])), donde).toBeLessThanOrEqual(30);
      }
  });
  it("etapas seguidas acaban y empiezan a la misma altura", () => {
    for (const [ruta, etapas] of Object.entries(PERFILES))
      for (const [orden, [, , a]] of Object.entries(etapas)) {
        const b = etapas[Number(orden) + 1]?.[2];
        if (b) expect(Math.abs(b[0] - a[60]), `${ruta} ${orden}`).toBeLessThanOrEqual(15);
      }
  });
  it("pasa por los puertos conocidos del Francés", () => {
    const max = (o: number) => perfilAlturas(de("frances").filter((e) => e.orden === o))!.max;
    expect(max(1)).toBeGreaterThan(1400); // Lepoeder, 1.430
    expect(max(24)).toBeGreaterThan(1480); // Cruz de Ferro, 1.504
    expect(max(27)).toBeGreaterThan(1320); // Alto do Poio, 1.335
  });
  it("une etapas y deja hueco donde falta alguna, sin sumar solo una parte", () => {
    const f = perfilAlturas(de("frances"))!;
    expect(f.trozos).toHaveLength(1);
    expect(f.sube).toBeGreaterThan(5000);
    const n = perfilAlturas(de("norte"))!;
    expect(n.trozos).toHaveLength(3);
    expect(n.sube).toBeNull();
    const falta = de("norte").find((e) => e.orden === 7)!;
    const antes = de("norte").filter((e) => e.orden < 7).reduce((a, e) => a + e.km, 0);
    expect(alturaEn(n, antes + falta.km / 2)).toBeNull();
    expect(perfilAlturas([falta])).toBeNull();
    expect(alturaEn(f, 0)!.km).toBe(0);
  });
  it("un llano se ve llano", () => {
    expect(escalaAlturas({ min: 800, max: 850 })).toEqual({ desde: 800, hasta: 1100 });
    expect(escalaAlturas({ min: 100, max: 1400 })).toEqual({ desde: 100, hasta: 1400 });
  });
});
