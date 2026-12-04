import { idiomaApp, rutaDentroDe, type Limites } from "@compostela/core";
import L from "leaflet";

/**
 * Fondo del mapa (web).
 *
 * - Si hay `EXPO_PUBLIC_PMTILES` (la URL de nuestro fichero PMTiles en
 *   Cloudflare R2, un recorte de la zona de los Caminos hecho con Protomaps),
 *   se dibuja ese mapa en el navegador: es nuestro, sin límites de uso ajenos
 *   y se podrá guardar para ir sin conexión.
 * - Si no hay URL, si no responde a tiempo o si la ruta se sale del recorte,
 *   se usa el de OpenStreetMap (o el de `EXPO_PUBLIC_TESELAS`). Así, si un día
 *   hay que cortar el fichero propio, nadie se queda sin mapa.
 */
const PMTILES = process.env.EXPO_PUBLIC_PMTILES || "";
const TESELAS = process.env.EXPO_PUBLIC_TESELAS || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const ATRIBUCION_TESELAS = process.env.EXPO_PUBLIC_TESELAS_ATRIBUCION || OSM;
const ATRIBUCION_PROPIA = `${OSM} · <a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a>`;
/** Si el fichero propio tarda más que esto en responder, se usa el de reserva. */
const ESPERA_MS = 5000;

function capaReserva(): L.Layer {
  return L.tileLayer(TESELAS, { maxZoom: 18, attribution: ATRIBUCION_TESELAS });
}

let comprobacion: Promise<{ limites: Limites; maxZoom: number } | null> | null = null;

/** Lee la cabecera del fichero una sola vez por sesión (unos pocos KB). */
async function cabecera(pm: import("pmtiles").PMTiles) {
  comprobacion ??= Promise.race([
    pm.getHeader().then((h) => ({
      limites: { oeste: h.minLon, sur: h.minLat, este: h.maxLon, norte: h.maxLat },
      maxZoom: h.maxZoom,
    })),
    new Promise<null>((ok) => setTimeout(() => ok(null), ESPERA_MS)),
  ]).catch(() => null);
  const r = await comprobacion;
  if (!r) comprobacion = null; // la próxima vez se vuelve a intentar
  return r;
}

/** Capa de fondo para una ruta: la propia si la cubre y responde; si no, la de reserva. */
export async function capaFondo(puntos: readonly { lat: number; lon: number }[]): Promise<L.Layer> {
  if (!PMTILES) return capaReserva();
  try {
    const { PMTiles } = await import("pmtiles");
    const pm = new PMTiles(PMTILES);
    const info = await cabecera(pm);
    if (!info || !rutaDentroDe(info.limites, puntos)) return capaReserva();
    // protomaps-leaflet usa el Leaflet global.
    (globalThis as unknown as { L: typeof L }).L = L;
    const { leafletLayer } = await import("protomaps-leaflet");
    return leafletLayer({
      url: pm,
      flavor: "light",
      lang: idiomaApp(), // nombres de lugares en el idioma de la app si existen en OSM
      maxDataZoom: info.maxZoom,
      attribution: ATRIBUCION_PROPIA,
    }) as unknown as L.Layer;
  } catch {
    return capaReserva();
  }
}
