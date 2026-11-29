import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DICCIONARIOS, idiomaDesdeLocales, setIdiomaApp, tr } from ".";

/** Todos los textos tr("…") del código: el núcleo y la app móvil. */
function textosDelCodigo(): Set<string> {
  const raices = [resolve(__dirname, ".."), resolve(__dirname, "../../../../apps/mobile/src")];
  const textos = new Set<string>();
  const patron = /\btr\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
  const recorrer = (dir: string) => {
    for (const entrada of readdirSync(dir, { withFileTypes: true })) {
      const nombre = entrada.name;
      const ruta = join(dir, nombre);
      if (entrada.isDirectory()) {
        if (nombre !== "node_modules" && nombre !== "i18n") recorrer(ruta);
      } else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\./.test(nombre)) {
        for (const m of readFileSync(ruta, "utf8").matchAll(patron)) {
          const crudo = m[2];
          if (m[1] === "`" && crudo.includes("${")) {
            throw new Error(`tr() con plantilla dinámica en ${ruta}: usa {variables}`);
          }
          textos.add(m[1] === '"' ? JSON.parse(`"${crudo}"`) : crudo.replace(/\\(.)/g, "$1"));
        }
      }
    }
  };
  raices.forEach(recorrer);
  return textos;
}

const variables = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("traducciones", () => {
  const textos = textosDelCodigo();

  it("hay textos que traducir", () => {
    expect(textos.size).toBeGreaterThan(100);
  });

  for (const [idioma, dicc] of Object.entries(DICCIONARIOS)) {
    it(`${idioma}: están todos los textos y con las mismas variables`, () => {
      const faltan = [...textos].filter((t) => !(t in dicc));
      expect(faltan, `faltan en ${idioma}`).toEqual([]);
      const malas = [...textos].filter((t) => variables(t).join() !== variables(dicc[t]).join());
      expect(malas, `variables distintas en ${idioma}`).toEqual([]);
    });
  }

  it("rellena variables y elige idioma del dispositivo", () => {
    setIdiomaApp("es");
    expect(tr("Paso {n} de {total}", { n: 1, total: 4 })).toBe("Paso 1 de 4");
    expect(idiomaDesdeLocales(["pt-BR"])).toBe("pt");
    expect(idiomaDesdeLocales(["zh-Hant-TW", "en"])).toBe("zh");
    expect(idiomaDesdeLocales(["pl-PL"])).toBe("en");
  });
});
