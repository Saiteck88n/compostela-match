import { describe, expect, it } from "vitest";
import { MOTIVOS_DENUNCIA, familiaDelCamino, razonesCompatibilidad, rompehielos, textoPlazas } from "./comunidad";

const yo = { ritmo: "moderado" as const, modo: "pie" as const };

describe("razonesCompatibilidad", () => {
  it("cuenta días, idiomas, ritmo y modo", () => {
    expect(
      razonesCompatibilidad(
        { semanas_coincidencia: 3, idiomas_comunes: ["es", "en"], ritmo: "moderado", modo: "pie" },
        yo,
      ),
    ).toEqual(["Coincidís 3 semanas", "Habláis español y inglés", "Mismo ritmo (moderado)", "Los dos a pie"]);
  });

  it("singular para una semana y aviso si no hay idioma común", () => {
    expect(
      razonesCompatibilidad({ semanas_coincidencia: 1, idiomas_comunes: [], ritmo: "rapido", modo: "bici" }, yo),
    ).toEqual(["Coincidís 1 semana", "Sin idioma en común"]);
  });

  it("sin semanas en común no lo menciona", () => {
    expect(
      razonesCompatibilidad({ semanas_coincidencia: 0, idiomas_comunes: ["es"], ritmo: "rapido", modo: "bici" }, yo),
    ).toEqual(["Habláis español"]);
  });
});

describe("motivos de denuncia", () => {
  it("coinciden con los que acepta la base de datos", () => {
    expect(MOTIVOS_DENUNCIA.map((m) => m.k).sort()).toEqual(
      ["acoso", "contenido_sexual", "menor", "otro", "peligro", "spam", "suplantacion"],
    );
  });
});

describe("textoPlazas", () => {
  it("cuenta plazas o dice que está completo", () => {
    expect(textoPlazas(2, 5)).toBe("2/5 plazas");
    expect(textoPlazas(5, 5)).toBe("Completo");
  });
});

describe("rompehielos", () => {
  it("usa las fechas si las sabe", () => {
    const ideas = rompehielos({ ruta_id: "frances", modo: "pie", fecha_inicio: "2026-09-12" }, { fechaInicio: "2026-09-12", modo: "pie" });
    expect(ideas[0]).toContain("el mismo día");
    expect(ideas).toContain("¿Dormimos en albergues o prefieres reservar alojamiento?");
  });
  it("sin fechas pregunta por el inicio de la ruta", () => {
    const ideas = rompehielos({ ruta_id: "frances", modo: "bici", fecha_inicio: null }, { modo: "pie" });
    expect(ideas[0]).toContain("Camino Francés");
    expect(ideas[1]).toContain("en bici");
    expect(ideas).toHaveLength(3);
  });
  it("si ha marcado la etapa de hoy, empieza por ahí", () => {
    const ideas = rompehielos({ ruta_id: "frances", modo: "pie", fecha_inicio: null, etapa_hoy: 2 }, { modo: "pie" });
    expect(ideas[0]).toContain("hoy vas de");
  });
  it("si no habla español pero sí inglés, propone una frase en inglés", () => {
    const ideas = rompehielos({ ruta_id: "frances", modo: "pie", fecha_inicio: null, idiomas: ["en", "de"] }, { modo: "pie" });
    expect(ideas.at(-1)).toContain("Hi!");
  });
});

describe("familiaDelCamino", () => {
  const miembro = (id: string, usuario: string) => ({ id, usuario, organiza: false });
  it("junta conexiones y gente de tus grupos sin repetir ni contarte", () => {
    const f = familiaDelCamino(
      "yo",
      [{ id: "b", usuario: "bea" }, { id: "x", usuario: "bot", es_bot: true }],
      [
        { nombre: "Los de Sarria", estado: "miembro", vigente: true, miembros: [miembro("yo", "yo"), miembro("b", "bea"), miembro("a", "ana")] },
        { nombre: "Pendiente", estado: "pendiente", vigente: true, miembros: [miembro("z", "zoe")] },
        { nombre: "Caducado", estado: "miembro", vigente: false, miembros: [miembro("c", "carla")] },
      ],
    );
    expect(f).toEqual([
      { id: "b", usuario: "bea", conexion: true, grupos: ["Los de Sarria"] },
      { id: "a", usuario: "ana", conexion: false, grupos: ["Los de Sarria"] },
    ]);
  });
  it("vacía si no conociste a nadie", () => {
    expect(familiaDelCamino("yo", [], [])).toEqual([]);
  });
});
