import { describe, expect, it } from "vitest";
import { IDIOMAS, traductor } from "@/i18n";
import { rutasConEtapas, textosRuta } from "./caminos";
import { fichaPreguntas, preguntasRuta, resumenRuta } from "./fichas";

const es = traductor("es");
const de = (id: string) => rutasConEtapas().find((r) => r.ruta.id === id)!;
const preguntas = (id: string) => preguntasRuta(es, "es", textosRuta("es", de(id).ruta).nombre, de(id).ruta, de(id).etapas);

describe("respuestas de las rutas", () => {
  it("resume kilómetros y días con nuestros datos", () => {
    const r = de("frances");
    expect(resumenRuta(es, "es", r.ruta, r.etapas).join(" ")).toMatch(/764 km desde Saint-Jean-Pied-de-Port.*33 etapas.*31 días.*39/);
  });

  it("los últimos 100 km del Francés empiezan en Sarria", () => {
    expect(preguntas("frances").map((p) => p.texto).join(" ")).toContain("empiezan en Sarria");
  });

  it("no habla de la Compostela en la ruta que sale de Santiago", () => {
    expect(preguntas("finisterre").some((p) => p.titulo.includes("Compostela?"))).toBe(false);
  });

  it("no deja variables sin rellenar en ningún idioma", () => {
    for (const { k } of IDIOMAS)
      for (const { ruta, etapas } of rutasConEtapas()) {
        const t = traductor(k);
        const todo = JSON.stringify([resumenRuta(t, k, ruta, etapas), fichaPreguntas(preguntasRuta(t, k, textosRuta(k, ruta).nombre, ruta, etapas), k)]);
        expect(todo).not.toMatch(/\{\w+\}|undefined|NaN/);
      }
  });
});
