import { describe, expect, it } from "vitest";
import { PERFIL_VACIO } from "./catalogos";
import {
  filaAPerfil,
  mensajeErrorPerfil,
  motivoEsSensible,
  perfilAFila,
  rutaFotoPerfil,
  type PerfilFila,
} from "./perfil-db";
import type { PerfilUsuario } from "./types";

const perfil: PerfilUsuario = {
  ...PERFIL_VACIO,
  usuario: "ana_camino",
  edad: 30,
  foto: "data:image/jpeg;base64,xx",
  descripcion: "Salgo temprano.",
  idiomas: ["es", "gl"],
  origen: "Lugo",
  fechaInicio: "2026-09-16",
  rutaId: "primitivo",
  etapa: 2,
  paradas: ["comer"],
};

describe("perfilAFila / filaAPerfil", () => {
  it("el guardado general no toca la elección del filtro por género", () => {
    const fila = perfilAFila({ ...perfil, enFiltroGenero: true }, null);
    expect(fila).not.toHaveProperty("en_filtro_genero");
    expect(filaAPerfil({ id: "u1", ...fila }).enFiltroGenero).toBeNull();
    expect(filaAPerfil({ id: "u1", ...fila, en_filtro_genero: false }).enFiltroGenero).toBe(false);
  });

  it("ida y vuelta conserva todos los datos menos la foto", () => {
    const fila: PerfilFila = { id: "u1", ...perfilAFila(perfil, "u1/perfil.jpg") };
    expect(fila.fecha_inicio).toBe("2026-09-16");
    expect(fila.ruta_id).toBe("primitivo");
    expect(fila.foto_path).toBe("u1/perfil.jpg");
    expect(filaAPerfil(fila, perfil.foto)).toEqual(perfil);
  });

  it("la foto nunca viaja dentro de la fila", () => {
    const fila = perfilAFila(perfil, null);
    expect(JSON.stringify(fila)).not.toContain("base64");
  });

  it("una fecha vacía se guarda como null y vuelve como cadena vacía", () => {
    const fila = perfilAFila({ ...perfil, fechaInicio: "" }, null);
    expect(fila.fecha_inicio).toBeNull();
    expect(filaAPerfil({ id: "u1", ...fila }).fechaInicio).toBe("");
  });
});

describe("utilidades", () => {
  it("la foto va en la carpeta del usuario con nombre seguro", () => {
    expect(rutaFotoPerfil("abc", "f-123_x")).toBe("abc/f-123_x.jpg");
    expect(() => rutaFotoPerfil("abc", "../otro")).toThrow();
    expect(() => rutaFotoPerfil("abc", "")).toThrow();
  });

  it("la visibilidad viaja en la fila", () => {
    expect(perfilAFila({ ...perfil, visible: false }, null).visible).toBe(false);
  });

  it("solo el motivo espiritual es sensible", () => {
    expect(motivoEsSensible("espiritual")).toBe(true);
    expect(motivoEsSensible("deporte")).toBe(false);
  });

  it("los errores se traducen sin detalles técnicos", () => {
    expect(mensajeErrorPerfil("23505")).toMatch(/nombre de usuario/);
    expect(mensajeErrorPerfil("XX000")).toMatch(/conexión/);
    expect(mensajeErrorPerfil(undefined)).not.toMatch(/XX|error/i);
  });
});
