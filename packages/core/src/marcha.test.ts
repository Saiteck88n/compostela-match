import { describe, expect, it } from "vitest";
import {
  chatsBurbuja,
  empezarMarcha,
  entrenamiento,
  esEntrenamiento,
  nombreMarcha,
  kmQueFaltan,
  leerCaminatas,
  leerMarcha,
  pausarMarcha,
  pausarSiOlvidada,
  ritmoMarcha,
  seguirMarcha,
  sumarLectura,
  terminarMarcha,
  textoReloj,
  textoRitmo,
  tiempoMarcha,
  tiempoQueFalta,
  type Lectura,
  type Marcha,
} from "./index";

const MIN = 60_000;
const etapa = { rutaId: "frances", orden: 3, desde: "A", hasta: "B", modo: "pie" as const, kmEtapa: 20 };
/** Lectura a `m` metros al norte del inicio, en el minuto `min`. */
const en = (m: number, min: number, precision = 10): Lectura => ({ lat: 42 + m / 111_194.93, lon: -1, t: min * MIN, precision });

function andar(m: Marcha, lecturas: Lectura[], ultima: Lectura | null = null) {
  for (const l of lecturas) ({ marcha: m, ultima } = sumarLectura(m, ultima, l));
  return { marcha: m, ultima };
}

describe("etapa en marcha", () => {
  it("suma distancia y tiempo por kilómetro", () => {
    // 100 m por minuto y medio: 15 min/km.
    const { marcha } = andar(empezarMarcha(etapa, 0), Array.from({ length: 26 }, (_, i) => en(i * 100, i * 1.5)));
    expect(marcha.km).toBeCloseTo(2.5, 2);
    expect(marcha.parciales).toHaveLength(2);
    marcha.parciales.forEach((s) => expect(Math.abs(s - 900)).toBeLessThanOrEqual(1));
    expect(kmQueFaltan(marcha)).toBeCloseTo(17.5, 2);
    expect(textoRitmo(ritmoMarcha(marcha.km, tiempoMarcha(marcha, 37.5 * MIN))!)).toBe("15:00");
    expect(tiempoQueFalta(marcha, 37.5 * MIN)! / MIN).toBeCloseTo(262.5, 0);
  });
  it("reparte los kilómetros si el móvil estuvo un rato con la pantalla apagada", () => {
    const { marcha } = andar(empezarMarcha(etapa, 0), [en(0, 0), en(3001, 45)]);
    expect(marcha.parciales).toHaveLength(3);
    marcha.parciales.forEach((s) => expect(Math.abs(s - 900)).toBeLessThanOrEqual(1));
  });
  it("no cuenta el temblor, las lecturas malas ni ir en coche", () => {
    const m = empezarMarcha(etapa, 0);
    expect(andar(m, [en(0, 0), en(8, 1), en(0, 2), en(9, 3)]).marcha.km).toBe(0);
    expect(andar(m, [en(0, 0), en(500, 5, 200)]).marcha.km).toBe(0);
    const r = andar(m, [en(0, 0), en(5000, 5), en(5100, 6.5)]);
    expect(r.marcha.km).toBeCloseTo(0.1, 2);
  });
  it("en pausa no corre el reloj ni la distancia", () => {
    let m = pausarMarcha(empezarMarcha(etapa, 0), 10 * MIN);
    expect(tiempoMarcha(m, 60 * MIN)).toBe(10 * MIN);
    expect(sumarLectura(m, en(0, 0), en(500, 30))).toEqual({ marcha: m, ultima: null });
    m = seguirMarcha(m, 60 * MIN);
    expect(tiempoMarcha(m, 65 * MIN)).toBe(15 * MIN);
  });
  it("no cuenta posiciones de antes de empezar ni de durante la pausa", () => {
    const m = empezarMarcha(etapa, 10 * MIN);
    const r = andar(m, [en(0, 2), en(1000, 11), en(1100, 13)]);
    expect(r.marcha.km).toBeCloseTo(0.1, 2);
  });
  it("una marcha olvidada se pausa sola y no suma la noche", () => {
    const m = empezarMarcha(etapa, 0);
    expect(pausarSiOlvidada(m, 15 * 60 * MIN)).toBe(m);
    const p = pausarSiOlvidada(m, 40 * 60 * MIN);
    expect(p.corre).toBeNull();
    expect(p.acumulado).toBe(16 * 60 * MIN);
    expect(pausarSiOlvidada(p, 80 * 60 * MIN)).toBe(p);
  });
  it("no inventa ritmo al empezar", () => {
    expect(ritmoMarcha(0.1, 5 * MIN)).toBeNull();
    expect(tiempoQueFalta(empezarMarcha(etapa, 0), MIN)).toBeNull();
  });
  it("escribe los tiempos", () => {
    expect(textoReloj(309_000)).toBe("5:09");
    expect(textoReloj(3_909_000)).toBe("1:05:09");
  });
  it("lo que se guarda no lleva coordenadas y se lee con cuidado", () => {
    const { marcha } = andar(empezarMarcha(etapa, 0), [en(0, 0), en(1000, 15)]);
    const c = terminarMarcha(marcha, 15 * MIN);
    expect(JSON.stringify([marcha, c])).not.toMatch(/lat|lon/);
    expect(c.segundos).toBe(900);
    expect(leerMarcha(JSON.stringify(marcha))).toEqual(marcha);
    expect(leerCaminatas(JSON.stringify([c, { km: "x" }, null]))).toEqual([c]);
    expect(leerMarcha("{roto")).toBeNull();
    for (const mal of [{ corre: undefined }, { corre: "ayer" }, { modo: "coche" }, { parciales: [null] }])
      expect(leerMarcha(JSON.stringify({ ...marcha, ...mal }))).toBeNull();
    expect(leerCaminatas("{}")).toEqual([]);
  });
});

describe("entrenamiento", () => {
  it("se mide y se guarda sin pueblos", () => {
    const m = empezarMarcha(entrenamiento("frances", "pie"), 0);
    expect(esEntrenamiento(m)).toBe(true);
    expect(nombreMarcha(m)).toBe("Entrenamiento");
    expect(leerMarcha(JSON.stringify(m))).toEqual(m);
    const c = terminarMarcha(m, MIN);
    expect(leerCaminatas(JSON.stringify([c]))).toEqual([c]);
    expect(nombreMarcha(empezarMarcha(etapa, 0))).toBe("A → B");
  });
});

describe("ventana flotante", () => {
  const chat = (nombre: string, cuantos: number) => ({ nombre, cuantos, ruta: `chat/${nombre}` });
  const chats = [chat("a", 1), chat("b", 0), chat("c", 5), chat("d", 2), chat("e", 3)];
  it("suma los mensajes nuevos y enseña los tres chats con más", () => {
    const r = chatsBurbuja(chats, false);
    expect(r.total).toBe(11);
    expect(r.chats.map((c) => c.nombre)).toEqual(["c", "e", "d"]);
  });
  it("con el bloqueo puesto no enseña nombres", () => {
    expect(chatsBurbuja(chats, true)).toEqual({ total: 11, chats: [] });
  });
});
