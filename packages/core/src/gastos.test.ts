import { describe, expect, it } from "vitest";
import { comoSaldar, leerImporte, repartir, saldos, type CuentasGrupo, type Gasto } from "./gastos";

const persona = (id: number) => ({ id, nombre: `p${id}`, yo: id === 1, dentro: true });
const gasto = (paga: number, centimos: number, entre: number[], tipo: Gasto["tipo"] = "gasto"): Gasto => ({
  id: centimos, tipo, concepto: "x", centimos, paga, fecha: "2027-05-01", autor: "p1", lo_apunte_yo: true, anulado: false, anulado_por: null, puedo_anular: true, partes: repartir(centimos, entre),
});
const grupo = (gastos: Gasto[]): CuentasGrupo => ({ version: "0-0", personas: [1, 2, 3].map(persona), gastos });

describe("gastos del grupo", () => {
  it("lee importes con coma o punto y rechaza lo raro", () => {
    expect(["12,50", "12.5", " 12 € ", "0,07"].map(leerImporte)).toEqual([1250, 1250, 1200, 7]);
    for (const mal of ["", "0", "-3", "1,234", "1.000,50", "doce", "10001", "1e3"]) expect(leerImporte(mal), mal).toBeNull();
  });
  it("reparte sin perder ni un céntimo", () => {
    expect(repartir(1000, [1, 2, 3]).map((p) => p.centimos)).toEqual([334, 333, 333]);
    expect(repartir(2, [1, 2, 3])).toEqual([{ cuenta: 1, centimos: 1 }, { cuenta: 2, centimos: 1 }]);
    expect(repartir(100, [])).toEqual([]);
  });
  it("los saldos suman cero y los pagos dejan a todo el mundo en paz", () => {
    const g = grupo([gasto(1, 1000, [1, 2, 3]), gasto(2, 450, [2, 3]), gasto(3, 77, [1])]);
    const s = saldos(g);
    expect([...s.values()].reduce((a, b) => a + b, 0)).toBe(0);
    const pagos = comoSaldar(s);
    expect(pagos.length).toBeLessThanOrEqual(2);
    const despues = saldos({ ...g, gastos: [...g.gastos, ...pagos.map((p) => gasto(p.de, p.centimos, [p.a], "pago"))] });
    expect([...despues.values()]).toEqual([0, 0, 0]);
  });
  it("lo quitado no cuenta", () => {
    expect([...saldos(grupo([{ ...gasto(1, 900, [1, 2, 3]), anulado: true }])).values()]).toEqual([0, 0, 0]);
  });
  it("sin deudas no hay nada que pagar", () => {
    expect(comoSaldar(saldos(grupo([])))).toEqual([]);
  });
});
