import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  guardado: null as string | null,
  nivel: 3,
  acierta: true,
  falla: false,
  avisar: (_: string) => {},
}));
vi.mock("react-native", () => ({
  Platform: { OS: "android" },
  AppState: {
    currentState: "active",
    addEventListener(_: string, f: (s: string) => void) {
      this.currentState = "active";
      m.avisar = (s) => {
        this.currentState = s;
        f(s);
      };
    },
  },
}));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: () => new Promise((r, falla) => setTimeout(() => (m.falla ? falla(new Error("disco")) : r(m.guardado)), 5)),
    setItem: async (_: string, v: string) => void (m.guardado = v),
    removeItem: async () => void (m.guardado = null),
  },
}));
vi.mock("expo-local-authentication", () => ({
  SecurityLevel: { NONE: 0 },
  getEnrolledLevelAsync: async () => m.nivel,
  authenticateAsync: async () => ({ success: m.acierta }),
}));
// Fuera de un componente basta con leer el estado actual.
vi.mock("react", () => ({ useSyncExternalStore: (_: unknown, leer: () => unknown) => leer() }));

/** Arranca la app de cero con lo que haya guardado en el móvil. */
async function arrancar(guardado: string | null) {
  vi.resetModules();
  m.guardado = guardado;
  const b = await import("./bloqueo");
  const alArrancar = b.useBloqueo().fase;
  await new Promise((r) => setTimeout(r, 40));
  return { ...b, alArrancar, fase: () => b.useBloqueo().fase };
}

beforeEach(() => {
  m.nivel = 3;
  m.acierta = true;
  m.falla = false;
  vi.useRealTimers();
});

describe("bloqueo con huella", () => {
  it("sin activarlo, la app se abre como siempre", async () => {
    const b = await arrancar(null);
    expect(b.alArrancar).toBe("cargando");
    expect(b.useBloqueo()).toEqual({ activo: false, fase: "abierta", sinEstrenar: false });
    m.avisar("background");
    expect(b.fase()).toBe("abierta");
  });

  it("activado, arranca cerrada y sin enseñar nada", async () => {
    const b = await arrancar("1");
    expect(b.useBloqueo()).toEqual({ activo: true, fase: "cerrada", sinEstrenar: true });
    b.abrir();
    expect(b.useBloqueo()).toEqual({ activo: true, fase: "abierta", sinEstrenar: false });
  });

  it("tapa la app al salir y solo pide la huella pasado un minuto", async () => {
    const b = await arrancar("1");
    b.abrir();
    vi.useFakeTimers({ now: 1_000_000 });
    m.avisar("background");
    expect(b.fase()).toBe("tapada");
    vi.setSystemTime(1_030_000);
    m.avisar("active");
    expect(b.fase()).toBe("abierta");
    m.avisar("background");
    vi.setSystemTime(1_100_000);
    m.avisar("active");
    expect(b.fase()).toBe("cerrada");
    // Salir y volver con la pantalla de bloqueo puesta no la quita.
    m.avisar("background");
    m.avisar("active");
    expect(b.fase()).toBe("cerrada");
  });

  it("al activarlo no se bloquea en ese momento, y quitarlo exige identificarse", async () => {
    const b = await arrancar(null);
    expect(await b.cambiarBloqueo(true)).toBe("si");
    expect(b.useBloqueo()).toMatchObject({ activo: true, fase: "abierta" });
    m.acierta = false;
    expect(await b.cambiarBloqueo(false)).toBe("no");
    expect(b.useBloqueo().activo).toBe(true);
    expect(m.guardado).toBe("1");
  });

  it("si el móvil no tiene bloqueo de pantalla, no se puede activar ni saltar", async () => {
    m.nivel = 0;
    const b = await arrancar("1");
    expect(await b.identificar()).toBe("sin-proteccion");
    expect(b.fase()).toBe("cerrada");
  });

  it("si sales justo al identificarte, no se queda abierta", async () => {
    const b = await arrancar("1");
    vi.useFakeTimers({ now: 1_000_000 });
    m.avisar("background");
    b.abrir();
    expect(b.fase()).toBe("tapada");
    expect(b.sePuedeUsar()).toBe(false);
    vi.setSystemTime(1_100_000);
    m.avisar("active");
    expect(b.fase()).toBe("cerrada");
  });

  it("si no se puede leer el ajuste, pide identificarse", async () => {
    m.falla = true;
    expect((await arrancar(null)).fase()).toBe("cerrada");
  });

  it("al cerrar sesión desde la pantalla de bloqueo, se sale de ella", async () => {
    const b = await arrancar("1");
    await b.olvidarBloqueo();
    expect(b.useBloqueo()).toEqual({ activo: false, fase: "abierta", sinEstrenar: false });
    expect(m.guardado).toBeNull();
  });
});
