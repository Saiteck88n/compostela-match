import { describe, expect, it } from "vitest";
import { avisoCaducidad, fechasGrupoValidas, finAlMoverInicio, sumarDias } from "./index";

describe("fechas de un grupo", () => {
  it("suma días cambiando de mes y de año", () => {
    expect(sumarDias("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("el fin va después del inicio y a 90 días como mucho", () => {
    expect(fechasGrupoValidas("2027-05-01", "2027-05-01")).toBe(true);
    expect(fechasGrupoValidas("2027-05-02", "2027-05-01")).toBe(false);
    expect(fechasGrupoValidas("2027-05-01", sumarDias("2027-05-01", 89))).toBe(true);
    expect(fechasGrupoValidas("2027-05-01", sumarDias("2027-05-01", 90))).toBe(false);
    expect(fechasGrupoValidas("", "")).toBe(true);
    expect(fechasGrupoValidas("2027-05-01", "")).toBe(false);
  });
  it("al mover el inicio, el viaje dura lo mismo", () => {
    expect(finAlMoverInicio("2027-05-10", { inicio: "2027-05-01", fin: "2027-05-05" }, 20)).toBe("2027-05-14");
    expect(finAlMoverInicio("2027-05-10", { inicio: "", fin: "" }, 20)).toBe("2027-05-29");
    expect(finAlMoverInicio("", { inicio: "2027-05-01", fin: "2027-05-05" }, 20)).toBe("");
  });
});

describe("aviso de caducidad", () => {
  const g = { estado: "miembro" as const, vigente: true, activo: true, fecha_fin: "2027-05-10", caduca: "2027-06-10", soy_creador: true };
  it("no dice nada durante el viaje ni a quien solo ha pedido plaza", () => {
    expect(avisoCaducidad(g, "2027-05-10")).toBeNull();
    expect(avisoCaducidad({ ...g, estado: "pendiente" }, "2027-06-09")).toBeNull();
  });
  it("avisa al terminar, cinco días antes de caducar y al caducar", () => {
    expect(avisoCaducidad(g, "2027-05-11")).toContain("ha terminado");
    expect(avisoCaducidad(g, "2027-06-04")).toContain("ha terminado");
    expect(avisoCaducidad(g, "2027-06-05")).toContain("cambia la fecha");
    expect(avisoCaducidad({ ...g, soy_creador: false }, "2027-06-10")).toContain("pide a quien organiza");
    expect(avisoCaducidad({ ...g, vigente: false }, "2027-06-11")).toContain("ha caducado");
  });
});
