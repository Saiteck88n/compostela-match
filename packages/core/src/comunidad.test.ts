import { describe, expect, it } from "vitest";
import { MOTIVOS_DENUNCIA, razonesCompatibilidad, textoPlazas } from "./comunidad";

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
