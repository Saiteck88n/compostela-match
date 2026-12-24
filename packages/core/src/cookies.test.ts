import { describe, expect, it } from "vitest";
import { DURACION_ELECCION_MS, VERSION_COOKIES, eleccionVigente, guardarEleccion } from "./cookies";

const AHORA = 1_800_000_000_000;

describe("elección de cookies", () => {
  it("recuerda lo elegido", () => {
    expect(eleccionVigente(guardarEleccion("aceptadas", AHORA), AHORA)).toBe("aceptadas");
    expect(eleccionVigente(guardarEleccion("rechazadas", AHORA), AHORA + 1000)).toBe("rechazadas");
  });
  it("vuelve a preguntar al cabo de un año", () => {
    const g = guardarEleccion("aceptadas", AHORA);
    expect(eleccionVigente(g, AHORA + DURACION_ELECCION_MS)).toBe("aceptadas");
    expect(eleccionVigente(g, AHORA + DURACION_ELECCION_MS + 1)).toBeNull();
  });
  it("vuelve a preguntar si cambian las cookies que se piden", () => {
    expect(eleccionVigente(JSON.stringify({ v: VERSION_COOKIES - 1, e: "aceptadas", t: AHORA }), AHORA)).toBeNull();
  });
  it("sin una elección clara no da nada por aceptado", () => {
    for (const malo of [null, "", "sí", "null", "1", "{}", JSON.stringify({ v: VERSION_COOKIES, e: "otra", t: AHORA })])
      expect(eleccionVigente(malo, AHORA)).toBeNull();
    expect(eleccionVigente(guardarEleccion("aceptadas", AHORA + 1), AHORA)).toBeNull();
  });
});
