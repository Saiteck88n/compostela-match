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
export const WEB_PUBLICA = "https://www.yagora.app";
export const URL_NORMAS = `${WEB_PUBLICA}/normas`;
export const URL_PRIVACIDAD = `${WEB_PUBLICA}/privacidad`;
export const URL_TERMINOS = `${WEB_PUBLICA}/terminos`;
/** La app (versión web), y destino de los enlaces de invitación. */
export const URL_APP = "https://yagora.app";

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
 * (https://…/invitacion#c=…) o de la app (yagora://invitacion#c=…).
 */
export function codigoDeInvitacion(url: string | null | undefined): string | null {
  if (!url) return null;
  const i = url.indexOf("#");
  if (i < 0) return null;
  const c = new URLSearchParams(url.slice(i + 1)).get("c");
  return esCodigoInvitacion(c) ? c : null;
}

/** Un enlace escrito en un mensaje. `dominio` es la web de verdad a la que lleva. */
export type EnlaceMensaje = { url: string; dominio: string; propio: boolean };
export type TrozoMensaje = { texto: string; enlace?: EnlaceMensaje };

const ENLACE = /(?:https?:\/\/|www\.)[^\s<>"。、，！？；）」』】]+/gi;
/** Solo letras normales: así no cuelan dominios que imitan a otro con letras de otro alfabeto. */
const DOMINIO = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/i;

/** Caracteres que no se ven o dan la vuelta al texto: harían leer otra dirección. */
// eslint-disable-next-line no-control-regex
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;

/** Lo escrito → enlace, o null si no es fiable (usuario delante de «@», IP, letras raras…). */
function enlaceDe(escrito: string): EnlaceMensaje | null {
  const url = /^www\./i.test(escrito) ? `https://${escrito}` : escrito;
  if (url.includes("\\") || INVISIBLE.test(url)) return null;
  const [, sitio = "", puerto = ""] = /^https?:\/\/([^/?#:]+)(:\d{1,5})?(?=[/?#]|$)/i.exec(url.toLowerCase()) ?? [];
  if (sitio.length > 253 || !DOMINIO.test(sitio)) return null;
  const propio = /^https:/i.test(url) && !puerto && (sitio === "yagora.app" || sitio === "www.yagora.app");
  return { url, dominio: sitio.replace(/^www\.(?=.*\.)/, "") + puerto, propio };
}

/** Quita la puntuación de la frase que queda pegada al final: «(mira https://a.com).» */
function sinPuntuacion(escrito: string): string {
  let fin = escrito.length;
  let deMas = escrito.split(")").length - escrito.split("(").length;
  for (; fin > 0; fin--) {
    const ultimo = escrito[fin - 1];
    if (ultimo === ")" && deMas > 0) deMas--;
    else if (!/[.,;:!?'*_…»”’\]}]/.test(ultimo)) break;
  }
  return escrito.slice(0, fin);
}

/** Parte un mensaje en texto y enlaces, en orden y sin perder nada. */
export function trozosMensaje(texto: string): TrozoMensaje[] {
  const trozos: TrozoMensaje[] = [];
  let desde = 0;
  for (const m of texto.matchAll(ENLACE)) {
    // «awww.que» no es un enlace.
    if (/[a-z0-9à-ÿ@]/i.test(texto[m.index - 1] ?? "")) continue;
    const escrito = sinPuntuacion(m[0]);
    const enlace = enlaceDe(escrito);
    if (!enlace) continue;
    if (m.index > desde) trozos.push({ texto: texto.slice(desde, m.index) });
    trozos.push({ texto: escrito, enlace });
    desde = m.index + escrito.length;
  }
  if (desde < texto.length || trozos.length === 0) trozos.push({ texto: texto.slice(desde) });
  return trozos;
}
