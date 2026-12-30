import { perfilAlturas, type Ruta, type Stage } from "@compostela/core";
import { rutasConEtapas } from "./caminos";

/** Días andando tantos kilómetros al día, sin descansos. */
export const dias = (km: number, alDia: number) => Math.ceil(km / alDia);

/** Lo que se compara al elegir ruta. `sube` es null si falta medir alguna etapa. */
export function comparativa() {
  return rutasConEtapas().map(({ ruta, etapas }) => ({
    ruta,
    etapas: etapas.length,
    a20: dias(ruta.km, 20),
    a25: dias(ruta.km, 25),
    sube: perfilAlturas(etapas)?.sube ?? null,
  }));
}

/** Las últimas etapas que suman al menos 100 km, en las rutas que acaban en Santiago. */
export function ultimosCien(): { ruta: Ruta; etapas: Stage[]; km: number }[] {
  return rutasConEtapas().flatMap(({ ruta, etapas }) => {
    if (!etapas[etapas.length - 1].to.startsWith("Santiago")) return [];
    let km = 0;
    let i = etapas.length;
    while (i > 0 && km < 100) km += etapas[--i].km;
    // Si la ruta entera es así de corta, no hay nada que recortar.
    return km >= 100 && i > 0 ? [{ ruta, etapas: etapas.slice(i), km }] : [];
  });
}
