import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  EDAD_MINIMA,
  GENEROS,
  IDIOMAS,
  MOTIVOS,
  PERFIL_VACIO,
  borrarPerfil,
  guardarPerfil,
  leerPerfil,
  suscribirPerfil,
} from "./perfil";

/** localStorage mínimo en memoria: los tests corren en Node, sin navegador. */
function crearStorage() {
  const datos = new Map<string, string>();
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
    clear: () => datos.clear(),
  };
}

const CLAVE = "compostela-match:perfil:v1";

beforeEach(() => {
  vi.stubGlobal("window", { localStorage: crearStorage() });
});

describe("reglas del perfil", () => {
  it("la edad mínima es 18", () => {
    expect(EDAD_MINIMA).toBe(18);
    expect(PERFIL_VACIO.edad).toBeGreaterThanOrEqual(EDAD_MINIMA);
  });

  it("los catálogos no tienen claves repetidas", () => {
    for (const cat of [GENEROS, IDIOMAS, MOTIVOS]) {
      const ks = cat.map((c) => c.k);
      expect(new Set(ks).size).toBe(ks.length);
    }
  });
});

describe("persistencia", () => {
  it("sin perfil guardado devuelve null", () => {
    expect(leerPerfil()).toBeNull();
  });

  it("guarda, lee y avisa a los suscriptores", () => {
    const fn = vi.fn();
    const quitar = suscribirPerfil(fn);
    const perfil = { ...PERFIL_VACIO, usuario: "ana" };
    expect(guardarPerfil(perfil)).toBe(true);
    expect(fn).toHaveBeenCalledOnce();
    expect(leerPerfil()).toEqual(perfil);
    quitar();
    borrarPerfil();
    expect(fn).toHaveBeenCalledOnce();
    expect(leerPerfil()).toBeNull();
  });

  it("devuelve la misma referencia si no ha cambiado", () => {
    guardarPerfil({ ...PERFIL_VACIO, usuario: "ana" });
    expect(leerPerfil()).toBe(leerPerfil());
  });

  it("completa los campos que faltan en perfiles antiguos", () => {
    window.localStorage.setItem(CLAVE, JSON.stringify({ usuario: "viejo" }));
    const p = leerPerfil();
    expect(p?.usuario).toBe("viejo");
    expect(p?.rutaId).toBe(PERFIL_VACIO.rutaId);
  });

  it("un JSON corrupto se trata como usuario nuevo", () => {
    window.localStorage.setItem(CLAVE, "{roto");
    expect(leerPerfil()).toBeNull();
  });
});
