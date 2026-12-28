/** Lectura y escritura inmediatas: el tema se decide antes de pintar nada. */
const CLAVE = "yagora.tema";

export const leerTema = (): string | null => window.localStorage.getItem(CLAVE);
export const guardarTema = (valor: string) => window.localStorage.setItem(CLAVE, valor);
