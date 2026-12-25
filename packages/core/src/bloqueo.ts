/**
 * Bloqueo opcional de la app con la huella, la cara o el PIN del móvil. Aquí
 * solo se decide cuándo toca pedirlo; comprobarlo es cosa del sistema.
 */

/** Tiempo fuera de la app sin que se vuelva a pedir (contestar una llamada, elegir una foto). */
export const GRACIA_BLOQUEO_MS = 60_000;

/**
 * Al volver a la app, ¿hay que pedir la huella otra vez? Si el reloj ha ido
 * hacia atrás no se puede saber cuánto ha pasado: se pide.
 */
export function pideDesbloqueo(salioEn: number, ahora: number): boolean {
  const fuera = ahora - salioEn;
  return fuera < 0 || fuera >= GRACIA_BLOQUEO_MS;
}
