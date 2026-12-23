/**
 * Tiempo real: la base de datos manda «toques» que solo dicen qué hay que
 * volver a mirar. El contenido se pide siempre por las funciones de siempre,
 * que comprueban los permisos.
 */

/** Qué hay que volver a mirar. */
export type Toque = "chat" | "grupo" | "quedada";

const TOQUES: readonly string[] = ["chat", "grupo", "quedada"];

/** Nombre del evento, el mismo que usa la base de datos. */
export const EVENTO_TOQUE = "toque";

/** Canal privado de una persona: solo ella puede escucharlo. */
export const canalDe = (usuarioId: string) => `usuario:${usuarioId}`;

/** Lee un toque recibido; null si no es uno conocido (p. ej. de una versión más nueva). */
export function leerToque(datos: unknown): Toque | null {
  if (typeof datos !== "object" || datos === null) return null;
  const que = (datos as { que?: unknown }).que;
  return typeof que === "string" && TOQUES.includes(que) ? (que as Toque) : null;
}

/**
 * Junta llamadas muy seguidas: la primera se hace al momento y las que lleguen
 * antes de `ms` se quedan en una sola al final. Así, una ráfaga de mensajes no
 * se convierte en una ráfaga de peticiones.
 */
export function agrupar(accion: () => void, ms: number): { pedir: () => void; cancelar: () => void } {
  let espera: ReturnType<typeof setTimeout> | null = null;
  let pendiente = false;
  const abrir = () => {
    espera = setTimeout(() => {
      espera = null;
      if (!pendiente) return;
      pendiente = false;
      accion();
      abrir();
    }, ms);
  };
  return {
    pedir() {
      if (espera) {
        pendiente = true;
        return;
      }
      accion();
      abrir();
    },
    cancelar() {
      if (espera) clearTimeout(espera);
      espera = null;
      pendiente = false;
    },
  };
}
