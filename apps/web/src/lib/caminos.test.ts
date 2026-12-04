import { describe, expect, it } from "vitest";
import { buscarEtapa, rutasConEtapas, slug, slugEtapa } from "./caminos";

describe("páginas de caminos", () => {
  it("hace slugs limpios", () => {
    expect(slug("Puente la Reina / Gares")).toBe("puente-la-reina-gares");
    expect(slug("A Coruña")).toBe("a-coruna");
  });

  it("cada etapa tiene un slug único dentro de su ruta y se encuentra por él", () => {
    for (const { ruta, etapas } of rutasConEtapas()) {
      const slugs = etapas.map(slugEtapa);
      expect(new Set(slugs).size).toBe(slugs.length);
      for (const e of etapas) expect(buscarEtapa(ruta.id, slugEtapa(e))?.etapa.orden).toBe(e.orden);
    }
  });

  it("no encuentra lo que no existe", () => {
    expect(buscarEtapa("frances", "999-x")).toBeNull();
    expect(buscarEtapa("inventada", "1")).toBeNull();
  });
});
