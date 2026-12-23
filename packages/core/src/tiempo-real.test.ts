import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { agrupar, canalDe, leerToque } from "./tiempo-real";

describe("leerToque", () => {
  it("reconoce los toques y descarta lo demás", () => {
    expect(leerToque({ que: "chat", id: "x" })).toBe("chat");
    expect(leerToque({ que: "quedada" })).toBe("quedada");
    for (const malo of [null, undefined, "chat", {}, { que: 1 }, { que: "otra" }]) expect(leerToque(malo)).toBeNull();
  });
  it("cada persona tiene su canal", () => {
    expect(canalDe("abc")).toBe("usuario:abc");
  });
});

describe("agrupar", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("hace la primera al momento y junta la ráfaga en una más", () => {
    const f = vi.fn();
    const g = agrupar(f, 300);
    for (let i = 0; i < 10; i++) g.pedir();
    expect(f).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(300);
    expect(f).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2000);
    expect(f).toHaveBeenCalledTimes(2);
    g.pedir();
    expect(f).toHaveBeenCalledTimes(3);
  });
  it("al cancelar no queda nada pendiente", () => {
    const f = vi.fn();
    const g = agrupar(f, 300);
    g.pedir();
    g.pedir();
    g.cancelar();
    vi.advanceTimersByTime(1000);
    expect(f).toHaveBeenCalledTimes(1);
  });
});
