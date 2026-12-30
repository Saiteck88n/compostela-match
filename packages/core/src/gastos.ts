import { localeApp } from "./i18n";

/**
 * Gastos del grupo: quién ha pagado qué y cómo quedar en paz. Solo son cuentas,
 * la app no mueve dinero. Todo va en céntimos enteros para que cuadre siempre.
 */

export type PersonaGastos = {
  id: number;
  /** null: ya no tiene cuenta, o no podéis veros. */
  nombre: string | null;
  yo: boolean;
  /** Sigue en el grupo: puede entrar en gastos nuevos. */
  dentro: boolean;
};
export type Gasto = {
  id: number;
  /** «pago»: alguien devuelve dinero a otra persona. */
  tipo: "gasto" | "pago";
  concepto: string | null;
  centimos: number;
  paga: number;
  fecha: string;
  /** Quién lo apuntó; null si ya no tiene cuenta o no podéis veros. */
  autor: string | null;
  lo_apunte_yo: boolean;
  /** Quitado: se sigue viendo, pero no cuenta. */
  anulado: boolean;
  anulado_por: string | null;
  puedo_anular: boolean;
  partes: { cuenta: number; centimos: number }[];
};
/** `version` cambia con cada apunte; el servidor rechaza apuntar sobre una vieja. */
export type CuentasGrupo = { version: string; personas: PersonaGastos[]; gastos: Gasto[] };
export type Deuda = { de: number; a: number; centimos: number };

export const MAX_CONCEPTO = 60;
/** 10.000 €: más es casi seguro un error al escribir. */
export const MAX_CENTIMOS = 1_000_000;

/** «12,50», «12.5» o «12» → céntimos; null si no es un importe válido. */
export function leerImporte(texto: string): number | null {
  const m = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(texto.replace(/[€\s]/g, ""));
  if (!m) return null;
  const c = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return c > 0 && c <= MAX_CENTIMOS ? c : null;
}

export const textoImporte = (centimos: number) =>
  new Intl.NumberFormat(localeApp(), { style: "currency", currency: "EUR" }).format(centimos / 100);

/** A partes iguales; los céntimos sueltos, uno a cada una de las primeras. */
export function repartir(centimos: number, cuentas: number[]): Gasto["partes"] {
  if (!cuentas.length) return [];
  const base = Math.floor(centimos / cuentas.length);
  const sobran = centimos - base * cuentas.length;
  return cuentas.map((cuenta, i) => ({ cuenta, centimos: base + (i < sobran ? 1 : 0) })).filter((p) => p.centimos > 0);
}

/** Lo que le deben (positivo) o debe (negativo) cada persona. */
export function saldos({ personas, gastos }: CuentasGrupo): Map<number, number> {
  const s = new Map(personas.map((p) => [p.id, 0]));
  const sumar = (id: number, c: number) => s.set(id, (s.get(id) ?? 0) + c);
  for (const g of gastos) {
    if (g.anulado) continue;
    sumar(g.paga, g.centimos);
    for (const p of g.partes) sumar(p.cuenta, -p.centimos);
  }
  return s;
}

/** Pagos para quedar en paz, con pocas transferencias: quien más debe paga a quien más se le debe. */
export function comoSaldar(saldo: Map<number, number>): Deuda[] {
  const orden = (a: { id: number; c: number }, b: { id: number; c: number }) => b.c - a.c || a.id - b.id;
  const deben = [...saldo].filter(([, c]) => c < 0).map(([id, c]) => ({ id, c: -c })).sort(orden);
  const cobran = [...saldo].filter(([, c]) => c > 0).map(([id, c]) => ({ id, c })).sort(orden);
  const pagos: Deuda[] = [];
  while (deben.length && cobran.length) {
    const centimos = Math.min(deben[0].c, cobran[0].c);
    pagos.push({ de: deben[0].id, a: cobran[0].id, centimos });
    for (const lista of [deben, cobran]) {
      lista[0].c -= centimos;
      if (lista[0].c === 0) lista.shift();
      lista.sort(orden);
    }
  }
  return pagos;
}
