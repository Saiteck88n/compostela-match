import * as SecureStore from "expo-secure-store";

/** Lectura y escritura inmediatas: el tema se decide antes de pintar nada. */
const CLAVE = "yagora.tema";

export const leerTema = (): string | null => SecureStore.getItem(CLAVE);
export const guardarTema = (valor: string) => SecureStore.setItem(CLAVE, valor);
