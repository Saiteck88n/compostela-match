import { PERFILES } from "./perfiles-datos";
import type { Stage } from "./types";

export type PuntoAltura = { km: number; alt: number };
export type PerfilAlturas = {
  km: number;
  /** Trozos seguidos: donde falta una etapa hay un hueco, no una línea inventada. */
  trozos: PuntoAltura[][];
  /** null si falta alguna etapa: sumar solo una parte engañaría. */
  sube: number | null;
  baja: number | null;
  min: number;
  max: number;
};

/** Perfil de una o varias etapas seguidas; null si no hay ninguna medida. */
export function perfilAlturas(etapas: Pick<Stage, "rutaId" | "orden" | "km">[]): PerfilAlturas | null {
  const trozos: PuntoAltura[][] = [];
  // En una ruta entera basta con menos puntos por etapa (no caben más en pantalla).
  const paso = etapas.length > 5 ? 5 : 1;
  let km = 0;
  let sube = 0;
  let baja = 0;
  let falta = false;
  let seguido = false;
  for (const e of etapas) {
    const datos = PERFILES[e.rutaId]?.[e.orden];
    if (!datos) {
      falta = true;
      seguido = false;
    } else {
      const [s, b, alturas] = datos;
      sube += s;
      baja += b;
      const n = alturas.length - 1;
      const puntos = alturas.map((alt, i) => ({ km: km + (e.km * i) / n, alt })).filter((_, i) => i % paso === 0 || i === n);
      if (seguido) trozos[trozos.length - 1].push(...puntos.slice(1));
      else trozos.push(puntos);
      seguido = true;
    }
    km += e.km;
  }
  if (!trozos.length) return null;
  const alturas = trozos.flat().map((p) => p.alt);
  return { km, trozos, sube: falta ? null : sube, baja: falta ? null : baja, min: Math.min(...alturas), max: Math.max(...alturas) };
}

/** Escala vertical: con menos de 300 m de diferencia, un llano parecería una montaña. */
export function escalaAlturas(p: Pick<PerfilAlturas, "min" | "max">): { desde: number; hasta: number } {
  const hasta = Math.max(p.max, p.min + 300);
  return { desde: p.min, hasta };
}

/** El punto medido más cercano a ese kilómetro (null si cae en un hueco). */
export function alturaEn(p: PerfilAlturas, km: number): PuntoAltura | null {
  const trozo = p.trozos.find((t) => km >= t[0].km && km <= t[t.length - 1].km);
  if (!trozo) return null;
  return trozo.reduce((a, b) => (Math.abs(b.km - km) < Math.abs(a.km - km) ? b : a));
}
