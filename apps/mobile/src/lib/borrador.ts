import { useCallback, useState, type SetStateAction } from "react";

/**
 * Estado que sobrevive a que la pantalla se vuelva a montar (por ejemplo, al
 * cambiar el idioma, que vuelve a pintar toda la app). Vive solo en memoria:
 * se pierde al cerrar o recargar la app, y nunca se guarda en el dispositivo.
 */
const memoria = new Map<string, unknown>();

export function useBorrador<T>(clave: string, inicial: T): [T, (v: SetStateAction<T>) => void] {
  const [valor, setValor] = useState<T>(() => (memoria.has(clave) ? (memoria.get(clave) as T) : inicial));
  const cambiar = useCallback(
    (v: SetStateAction<T>) =>
      setValor((prev) => {
        const nuevo = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
        memoria.set(clave, nuevo);
        return nuevo;
      }),
    [clave],
  );
  return [valor, cambiar];
}

/** Olvida los borradores (al terminar el registro o cerrar sesión). */
export function limpiarBorradores() {
  memoria.clear();
}
