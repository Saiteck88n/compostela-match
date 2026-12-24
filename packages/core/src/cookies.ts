/**
 * Elección sobre las cookies opcionales de la web pública (www.yagora.app).
 *
 * Hoy no hay ninguna cookie opcional: solo la de seguridad de Cloudflare, que
 * no necesita permiso. Quien añada un servicio opcional (analítica con cookies,
 * publicidad…) tiene que:
 *   1. cargarlo solo si `eleccionVigente(...) === "aceptadas"`, y borrar sus
 *      cookies si la persona cambia a «Rechazar»;
 *   2. explicarlo en el banner y en la política de privacidad;
 *   3. subir VERSION_COOKIES: el permiso vale para lo que se explicó al darlo,
 *      así que hay que volver a preguntar a todo el mundo.
 */
export const VERSION_COOKIES = 1;

/** Un año; después se vuelve a preguntar. */
export const DURACION_ELECCION_MS = 365 * 864e5;

export type EleccionCookies = "aceptadas" | "rechazadas";

export function guardarEleccion(eleccion: EleccionCookies, ahora: number): string {
  return JSON.stringify({ v: VERSION_COOKIES, e: eleccion, t: ahora });
}

/** La elección guardada, o null si no hay, ha caducado o es de otra versión: hay que preguntar. */
export function eleccionVigente(bruto: string | null, ahora: number): EleccionCookies | null {
  if (!bruto) return null;
  try {
    const g = JSON.parse(bruto) as { v?: unknown; e?: unknown; t?: unknown } | null;
    if (!g || g.v !== VERSION_COOKIES || typeof g.t !== "number") return null;
    if (g.t > ahora || ahora - g.t > DURACION_ELECCION_MS) return null;
    return g.e === "aceptadas" || g.e === "rechazadas" ? g.e : null;
  } catch {
    return null;
  }
}
