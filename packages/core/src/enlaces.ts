/**
 * Enlaces de "dónde dormir y comer" para cada localidad.
 *
 * No mostramos valoraciones ni precios: no podemos inventarlos y los de Google
 * o Booking no se pueden copiar sin contrato ni coste. En su lugar enlazamos a
 * sus búsquedas públicas, que son gratis, no necesitan clave y llevan al
 * usuario a las reseñas reales. Si algún día hay alta de afiliado en Booking,
 * solo hay que añadir su identificador aquí.
 */

import { tr } from "./i18n";

/** Páginas públicas de la web enlazadas desde la app. */
export const WEB_PUBLICA = "https://compostela-match.vercel.app";
export const URL_NORMAS = `${WEB_PUBLICA}/normas`;
export const URL_PRIVACIDAD = `${WEB_PUBLICA}/privacidad`;
export const URL_TERMINOS = `${WEB_PUBLICA}/terminos`;
/** La app (versión web) mientras no esté en las tiendas. */
export const URL_APP = "https://compostela-match-mobile.vercel.app";

export type TipoEnlace = "albergues" | "alojamiento" | "comer" | "mapa";

export type EnlaceLocalidad = {
  tipo: TipoEnlace;
  etiqueta: string;
  /** Quién abre el enlace, para que el usuario sepa adónde va. */
  destino: "Google Maps" | "Booking.com";
  url: string;
};

const mapsBusqueda = (q: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/** Quita lo que va tras una coma o paréntesis: "Catedral, Obradoiro" → "Catedral". */
function limpiar(localidad: string): string {
  return localidad.split(/[,(]/)[0].trim();
}

export function enlacesLocalidad(localidad: string): EnlaceLocalidad[] {
  const lugar = limpiar(localidad);
  if (!lugar) return [];
  return [
    {
      tipo: "albergues",
      etiqueta: tr("Albergues"),
      destino: "Google Maps",
      url: mapsBusqueda(`albergue de peregrinos ${lugar}`),
    },
    {
      tipo: "alojamiento",
      etiqueta: tr("Hoteles y hostales"),
      destino: "Booking.com",
      url: `https://www.booking.com/searchresults.es.html?ss=${encodeURIComponent(lugar)}&group_adults=1&no_rooms=1`,
    },
    {
      tipo: "comer",
      etiqueta: tr("Dónde comer"),
      destino: "Google Maps",
      url: mapsBusqueda(`restaurantes ${lugar}`),
    },
    {
      tipo: "mapa",
      etiqueta: tr("Ver en el mapa"),
      destino: "Google Maps",
      url: mapsBusqueda(lugar),
    },
  ];
}

/** Los códigos de invitación a un grupo son 32 bytes en hexadecimal. */
const CODIGO_INVITACION = /^[0-9a-f]{64}$/;

export function esCodigoInvitacion(c: unknown): c is string {
  return typeof c === "string" && CODIGO_INVITACION.test(c);
}

/** Enlace para unirse a un grupo: el código va tras «#», así no llega a ningún servidor. */
export function enlaceInvitacion(codigo: string): string {
  return `${URL_APP}/invitacion#c=${codigo}`;
}

/**
 * Código de invitación (#c=…) de un enlace completo, venga de la web
 * (https://…/invitacion#c=…) o de la app (compostelamatch://invitacion#c=…).
 */
export function codigoDeInvitacion(url: string | null | undefined): string | null {
  if (!url) return null;
  const i = url.indexOf("#");
  if (i < 0) return null;
  const c = new URLSearchParams(url.slice(i + 1)).get("c");
  return esCodigoInvitacion(c) ? c : null;
}
