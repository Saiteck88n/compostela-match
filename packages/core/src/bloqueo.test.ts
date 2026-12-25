import { describe, expect, it } from "vitest";
import { GRACIA_BLOQUEO_MS, pideDesbloqueo } from "./bloqueo";

describe("bloqueo de la app", () => {
  it("no molesta si vuelves enseguida", () => {
    expect(pideDesbloqueo(1000, 1000)).toBe(false);
    expect(pideDesbloqueo(1000, 1000 + GRACIA_BLOQUEO_MS - 1)).toBe(false);
  });
  it("lo pide al cumplirse el minuto", () => {
    expect(pideDesbloqueo(1000, 1000 + GRACIA_BLOQUEO_MS)).toBe(true);
  });
  it("si el reloj queda antes de la hora de salida, lo pide", () => {
    expect(pideDesbloqueo(5000, 4000)).toBe(true);
  });
});
