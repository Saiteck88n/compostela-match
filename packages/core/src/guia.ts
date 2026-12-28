import { etapasDeRuta } from "./data";
import { CONSEJOS, QUE_LLEVAR, QUE_VISITAR } from "./guia-datos";
import { tr } from "./i18n";
import { misEtapas } from "./mi-camino";
import type { Stage } from "./types";

/**
 * Guía del peregrino: qué llevar, qué visitar y consejos prácticos. El
 * contenido está verificado (cada elemento lleva su fuente) y de momento solo
 * está en español; los rótulos de la interfaz sí se traducen.
 */

export type CategoriaLlevar =
  | "documentos"
  | "mochila"
  | "calzado"
  | "ropa"
  | "descanso"
  | "botiquin_pies"
  | "higiene"
  | "tecnologia"
  | "agua_comida"
  | "extras_invierno"
  | "extras_verano"
  | "bici";

export type ElementoLlevar = {
  id: string;
  nombre: string;
  categoria: CategoriaLlevar | string;
  imprescindible: boolean;
  nota: string;
  fuente: string;
};

export type TipoLugar = "monumento" | "naturaleza" | "pueblo" | "museo" | "mirador" | "gastronomia";

export type LugarVisitar = {
  id: string;
  ruta: string;
  nombre: string;
  localidad: string;
  tipo: TipoLugar | string;
  descripcion: string;
  lat: number;
  lon: number;
  fuente: string;
  /** Etapa en la que queda, cuando la localidad no es un final de etapa. */
  tramo?: { from: string; to: string };
};

export type Consejo = { id: string; titulo: string; texto: string; fuente: string; soloBici?: true };

export { CONSEJOS, QUE_LLEVAR, QUE_VISITAR };

/** Categorías de la mochila en el orden en que se muestran. */
export const CATEGORIAS_LLEVAR: CategoriaLlevar[] = [
  "documentos",
  "mochila",
  "calzado",
  "ropa",
  "descanso",
  "botiquin_pies",
  "higiene",
  "tecnologia",
  "agua_comida",
  "extras_verano",
  "extras_invierno",
  "bici",
];

export function nombreCategoria(c: string): string {
  switch (c) {
    case "documentos":
      return tr("Documentos");
    case "mochila":
      return tr("Mochila");
    case "calzado":
      return tr("Calzado");
    case "ropa":
      return tr("Ropa");
    case "descanso":
      return tr("Para dormir");
    case "botiquin_pies":
      return tr("Botiquín y pies");
    case "higiene":
      return tr("Higiene");
    case "tecnologia":
      return tr("Tecnología");
    case "agua_comida":
      return tr("Agua y comida");
    case "extras_verano":
      return tr("Extra en verano");
    case "extras_invierno":
      return tr("Extra en invierno");
    case "bici":
      return tr("Si vas en bici");
    default:
      return c;
  }
}

export function nombreTipoLugar(t: string): string {
  switch (t) {
    case "monumento":
      return tr("Monumento");
    case "naturaleza":
      return tr("Naturaleza");
    case "pueblo":
      return tr("Pueblo");
    case "museo":
      return tr("Museo");
    case "mirador":
      return tr("Mirador");
    case "gastronomia":
      return tr("Gastronomía");
    default:
      return t;
  }
}

/** Lo que hay que llevar, sin la categoría de bici si vas a pie. */
export function queLlevar(modo: "pie" | "bici"): ElementoLlevar[] {
  return QUE_LLEVAR.filter((e) => modo === "bici" || e.categoria !== "bici");
}

/** Consejos prácticos: en bici, primero los de la bici. */
export function consejos(modo: "pie" | "bici"): Consejo[] {
  const generales = CONSEJOS.filter((c) => !c.soloBici);
  return modo === "bici" ? [...CONSEJOS.filter((c) => c.soloBici), ...generales] : generales;
}

/** Lugares que quedan en una etapa: en su final, o en su tramo si no es un final. */
export function lugaresDeEtapa(rutaId: string, etapa: Pick<Stage, "from" | "to">): LugarVisitar[] {
  return QUE_VISITAR.filter(
    (l) =>
      l.ruta === rutaId &&
      (l.tramo ? l.tramo.from === etapa.from && l.tramo.to === etapa.to : l.localidad === etapa.to),
  );
}

/**
 * Lugares de tu Camino en el orden del recorrido, con tu número de etapa
 * (null si no se puede situar en ninguna).
 */
export function lugaresDeRuta(rutaId: string, desde = 1): { lugar: LugarVisitar; etapa: number | null }[] {
  const etapas = misEtapas(rutaId, desde);
  const antes = etapas[0] ? etapas[0].orden - 1 : 0;
  const primera = etapas[0];
  return QUE_VISITAR.filter((l) => l.ruta === rutaId)
    .map((lugar) => {
      const e = lugar.tramo
        ? etapas.find((x) => x.from === lugar.tramo!.from && x.to === lugar.tramo!.to)
        : etapas.find((x) => x.to === lugar.localidad);
      // El punto de salida de la ruta cuenta como etapa 0.
      const enSalida = !e && primera && primera.from === lugar.localidad;
      return { lugar, etapa: e ? e.orden - antes : enSalida ? 0 : null };
    })
    // Los de antes de tu salida no se enseñan (no caen en ninguna etapa tuya).
    .filter((x) => antes === 0 || x.etapa !== null)
    .sort((a, b) => (a.etapa ?? 999) - (b.etapa ?? 999));
}

/** Enlace a Google Maps con las coordenadas del lugar. */
export function enlaceLugar(l: Pick<LugarVisitar, "lat" | "lon">): string {
  return `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lon}`;
}
