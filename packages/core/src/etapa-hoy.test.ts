import { describe, expect, it } from "vitest";
import { REPASO_ETAPA_MS, crearEtapaHoy, conexionesCerca, peregrinosCerca } from "./etapa-hoy";

function montar(inicial: number | null = 4) {
  const s = {
    servidor: inicial as number | null | undefined,
    lecturas: 0,
    reloj: 1000,
    dia: "2026-12-24",
    guardar: async (e: number | null) => {
      s.servidor = e;
    },
    leer: async () => s.servidor,
  };
  const e = crearEtapaHoy({
    leer: () => {
      s.lecturas++;
      return s.leer();
    },
    guardar: (x) => s.guardar(x),
    hoy: () => s.dia,
    ahora: () => s.reloj,
  });
  return { s, e };
}

describe("etapa de hoy compartida", () => {
  it("no se sabe hasta que responde el servidor", async () => {
    const { e } = montar();
    const p = e.repasar("ana", "frances");
    expect(e.ver().etapa).toBeUndefined();
    await p;
    expect(e.ver().etapa).toBe(4);
  });

  it("el cambio se ve al momento y avisa a todas las pantallas", async () => {
    const { s, e } = montar();
    await e.repasar("ana", "frances");
    const vistas: unknown[] = [];
    e.suscribir(() => vistas.push(e.ver().etapa));
    let terminar = () => {};
    s.guardar = () => new Promise<void>((ok) => (terminar = ok));
    const p = e.cambiar(19);
    expect(vistas).toEqual([19]);
    expect(e.ver().guardadas).toBe(0);
    terminar();
    await p;
    expect(e.ver()).toEqual({ etapa: 19, guardadas: 1 });
  });

  it("si el servidor no lo acepta, vuelve la anterior", async () => {
    const { s, e } = montar();
    await e.repasar("ana", "frances");
    s.guardar = async () => {
      throw new Error("3 veces");
    };
    await expect(e.cambiar(19)).rejects.toThrow("3 veces");
    expect(e.ver()).toEqual({ etapa: 4, guardadas: 0 });
  });

  it("una respuesta antigua no pisa un cambio posterior", async () => {
    const { s, e } = montar();
    let responder: (n: number) => void = () => {};
    s.leer = () => new Promise((ok) => (responder = ok));
    const p = e.repasar("ana", "frances");
    await e.cambiar(19);
    responder(4);
    await p;
    expect(e.ver().etapa).toBe(19);
  });

  it("no pregunta en cada cambio de pestaña, pero sí pasado un rato o al cambiar el día", async () => {
    const { s, e } = montar();
    await e.repasar("ana", "frances");
    await e.repasar("ana", "frances");
    expect(s.lecturas).toBe(1);
    s.reloj += REPASO_ETAPA_MS;
    await e.repasar("ana", "frances");
    expect(s.lecturas).toBe(2);
    s.dia = "2026-12-25";
    s.servidor = null;
    await e.repasar("ana", "frances");
    expect(e.ver().etapa).toBeNull();
  });

  it("sin red se queda la de hoy, pero no la de ayer", async () => {
    const { s, e } = montar();
    await e.repasar("ana", "frances");
    s.servidor = undefined;
    s.reloj += REPASO_ETAPA_MS;
    await e.repasar("ana", "frances");
    expect(e.ver().etapa).toBe(4);
    s.dia = "2026-12-25";
    await e.repasar("ana", "frances");
    expect(e.ver().etapa).toBeNull();
  });

  it("cambiar de ruta la quita y otra persona no ve la anterior", async () => {
    const { s, e } = montar();
    await e.repasar("ana", "frances");
    await e.repasar("ana", "norte");
    expect(e.ver().etapa).toBeNull();
    s.servidor = 7;
    const p = e.repasar("blas", "norte");
    expect(e.ver().etapa).toBeUndefined();
    await p;
    expect(e.ver().etapa).toBe(7);
  });
});

describe("cerca de ti hoy", () => {
  const c = (id: string, etapa_hoy: number | null, ruta_id = "frances") => ({ id, etapa_hoy, ruta_id });
  it("solo conexiones de tu ruta a una etapa o menos", () => {
    const todas = [c("a", 4), c("b", 6), c("c", 7), c("d", null), c("e", 5, "norte")];
    expect(conexionesCerca(todas, "frances", 5).map((x) => x.id)).toEqual(["a", "b"]);
    expect(conexionesCerca(todas, "frances", null)).toEqual([]);
  });
  it("suma la gente de tu etapa y las de al lado, sin nombres", () => {
    const r = new Map([[3, 10], [4, 3], [5, 4], [9, 50]]);
    expect(peregrinosCerca(r, 4)).toBe(17);
    expect(peregrinosCerca(r, 7)).toBe(0);
    expect(peregrinosCerca(r, null)).toBe(0);
  });
});
