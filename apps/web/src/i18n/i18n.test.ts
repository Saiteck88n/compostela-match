import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DICCIONARIOS_WEB, alternativas, enlace, soloEn, traductor } from ".";

/** Todos los textos t("…") de la web. */
function textosDeLaWeb(): Set<string> {
  const textos = new Set<string>();
  const patron = /\bt\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
  const recorrer = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const ruta = join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== "i18n") recorrer(ruta);
      } else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name)) {
        for (const m of readFileSync(ruta, "utf8").matchAll(patron)) {
          if (m[1] === "`" && m[2].includes("${")) throw new Error(`t() con plantilla dinámica en ${ruta}: usa {variables}`);
          textos.add(m[1] === '"' ? JSON.parse(`"${m[2]}"`) : m[2].replace(/\\(.)/g, "$1"));
        }
      }
    }
  };
  recorrer(resolve(__dirname, ".."));
  return textos;
}

describe("idiomas de la web", () => {
  const textos = textosDeLaWeb();

  it("encuentra los textos", () => {
    expect(textos.size).toBeGreaterThan(50);
  });

  for (const [idioma, dic] of Object.entries(DICCIONARIOS_WEB)) {
    it(`${idioma}: tiene todos los textos y con las mismas {variables}`, () => {
      const faltan = [...textos].filter((s) => !(s in dic));
      expect(faltan).toEqual([]);
      for (const s of textos) {
        const vars = (x: string) => [...x.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
        expect(vars(dic[s]), `${idioma}: ${s}`).toEqual(vars(s));
      }
    });

    it(`${idioma}: no guarda textos que ya no se usan`, () => {
      expect(Object.keys(dic).filter((k) => !textos.has(k))).toEqual([]);
    });
  }

  it("traduce y rellena variables", () => {
    expect(traductor("es")("Hola {n}", { n: 2 })).toBe("Hola 2");
    expect(traductor("en")("Abrir la app")).toBe("Open the app");
  });

  it("concuerda con la Vía de la Plata, que es femenina", () => {
    const f = "Las {n} etapas del {ruta} desde {desde} ({km} km). Encuentra con quién hacerlo en tus fechas y a tu ritmo.";
    expect(traductor("es")(f, { ruta: "Vía de la Plata" })).toContain("etapas de la Vía de la Plata");
    expect(traductor("es")(f, { ruta: "Vía de la Plata" })).toContain("con quién hacerla");
    expect(traductor("pt")(f, { ruta: "Via da Prata" })).toContain("etapas da Via da Prata");
    expect(traductor("pt")(f, { ruta: "Caminho Francês" })).toContain("etapas do Caminho Francês");
  });

  it("hace los enlaces de cada idioma", () => {
    expect(enlace("es", "/caminos")).toBe("/caminos");
    expect(enlace("en", "/caminos")).toBe("/en/caminos");
    expect(enlace("fr", "/")).toBe("/fr");
    expect(alternativas("de", "/normas")?.canonical).toBe("/de/normas");
    expect(soloEn(["es", "en"], "de", "/privacidad")).toEqual({ alternates: { canonical: "/de/privacidad" }, robots: { index: false, follow: true } });
    expect(Object.keys(soloEn(["es", "en"], "en", "/privacidad").alternates?.languages ?? {})).toEqual(["x-default", "es", "en"]);
  });
});
