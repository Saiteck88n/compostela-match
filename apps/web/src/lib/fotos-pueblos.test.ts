import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FOTOS_PUEBLOS, urlLicencia } from "./fotos-pueblos";
import { globosCamino } from "./portada";

describe("fotos de los pueblos", () => {
  it("cada foto existe, tiene autoría y cae en un pueblo del Camino Francés", () => {
    for (const f of FOTOS_PUEBLOS) {
      expect(existsSync(join(__dirname, "../../public", f.archivo)), f.archivo).toBe(true);
      expect(f.autoria).not.toBe("");
    }
    const globos = globosCamino();
    expect(globos.map((g) => g.pueblo)).toEqual(FOTOS_PUEBLOS.map((f) => f.pueblo));
    expect(globos[0].km).toBe(0);
    globos.slice(1).forEach((g, i) => expect(g.km).toBeGreaterThan(globos[i].km));
  });

  it("enlaza la licencia que toca", () => {
    expect(urlLicencia("BY-SA 3.0")).toBe("https://creativecommons.org/licenses/by-sa/3.0/");
  });
});
