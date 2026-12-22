import { afterEach, describe, expect, it } from "vitest";
import { DICCIONARIOS, setIdiomaApp, tr } from ".";
import { concordarRuta } from "./concordancia";

afterEach(() => setIdiomaApp("es"));

describe("concordarRuta", () => {
  it("pone en femenino la Vía de la Plata", () => {
    expect(concordarRuta("es", "km del {ruta}", "Vía de la Plata")).toBe("km de la {ruta}");
    expect(concordarRuta("es", "¿Con quién hacer el {ruta}?", "Vía de la Plata")).toBe("¿Con quién hacer la {ruta}?");
    expect(concordarRuta("pt", "km do {ruta}", "Via da Prata")).toBe("km da {ruta}");
    expect(concordarRuta("fr", "km du {ruta}", "Via de la Plata")).toBe("km de la {ruta}");
    expect(concordarRuta("it", "tappe del {ruta}", "Via de la Plata")).toBe("tappe della {ruta}");
    expect(concordarRuta("de", "km auf dem {ruta}", "Vía de la Plata")).toBe("km auf der {ruta}");
  });

  it("no toca las rutas masculinas ni las frases sin ruta", () => {
    expect(concordarRuta("es", "km del {ruta}", "Camino Francés")).toBe("km del {ruta}");
    expect(concordarRuta("es", "del todo", "Vía de la Plata")).toBe("del todo");
  });

  it("no deja artículos masculinos en ningún texto de la app", () => {
    const masculino = /(?<!\p{L})(del|el|do|o|pelo|du|le|il|des|dem|den|mon|mein|meu|mio) \{ruta\}/iu;
    for (const idioma of ["es", "pt", "fr", "it", "de"] as const) {
      for (const [es, traducida] of Object.entries(DICCIONARIOS.pt).map(([k]) => [k, idioma === "es" ? k : DICCIONARIOS[idioma][k]])) {
        expect(concordarRuta(idioma, traducida, "Via X"), `${idioma}: ${es}`).not.toMatch(masculino);
      }
    }
  });

  it("tr() lo aplica al rellenar", () => {
    setIdiomaApp("pt");
    expect(tr("Voy a hacer el {ruta}. ¿Te animas a caminar conmigo? Encuéntrame en Yagora:", { ruta: "Via da Prata" })).toContain("fazer a Via da Prata");
  });
});
