import { describe, expect, it } from "vitest";
import { estadoDenuncia, motivoMedida, puedeReclamar, textoMedida } from "./medidas";

describe("medidas de moderación", () => {
  it("distingue lo automático de lo que ha decidido una persona", () => {
    const auto = textoMedida({ tipo: "perfil", estado: "provisional", motivo: "menor" });
    expect(auto.texto).toContain("automática");
    expect(auto.texto).toContain("puede no ser cierta");
    const firme = textoMedida({ tipo: "perfil", estado: "firme", motivo: "spam" });
    expect(firme.texto).toContain("Lo ha decidido una persona");
    expect(firme.texto).not.toContain("automática");
  });

  it("no habla de denuncias si es por una cuenta anterior", () => {
    expect(textoMedida({ tipo: "perfil", estado: "provisional", motivo: "cuenta_anterior" }).texto).not.toContain("denuncia");
  });

  it("una reclamación por decisión", () => {
    expect(puedeReclamar({ estado: "provisional", recurso_estado: null })).toBe(true);
    expect(puedeReclamar({ estado: "firme", recurso_estado: null })).toBe(true);
    expect(puedeReclamar({ estado: "firme", recurso_estado: "rechazado" })).toBe(false);
    expect(puedeReclamar({ estado: "levantada", recurso_estado: null })).toBe(false);
  });

  it("siempre hay un motivo y un estado legibles", () => {
    expect(motivoMedida("algo_nuevo")).toBe("Puede incumplir las normas de la comunidad");
    expect(estadoDenuncia("pendiente")).toBe("Por revisar");
  });
});
