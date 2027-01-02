import { describe, expect, it } from "vitest";
import { etapasDeRuta } from "./data";
import { HABITANTES_FRANCES } from "./habitantes";

describe("habitantes del Camino Francés", () => {
  it("hay cifra de cada final de etapa y no sobra ninguna", () => {
    const finales = etapasDeRuta("frances").map((e) => e.to);
    expect(Object.keys(HABITANTES_FRANCES).sort()).toEqual([...finales].sort());
    expect(Object.values(HABITANTES_FRANCES).every((n) => n > 0)).toBe(true);
  });
});
