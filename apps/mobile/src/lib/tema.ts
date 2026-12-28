import { reloadAppAsync } from "expo";
import { Appearance } from "react-native";
import { guardarTema, leerTema } from "./tema-guardado";

/**
 * Claro, oscuro o como esté el móvil. Este fichero no puede importar el núcleo:
 * se ejecuta antes (ver `index.js`), para que los colores ya salgan bien.
 */
export type Apariencia = "auto" | "claro" | "oscuro";

export function aparienciaElegida(): Apariencia {
  try {
    const v = leerTema();
    return v === "claro" || v === "oscuro" ? v : "auto";
  } catch {
    return "auto"; // almacenamiento bloqueado: como el móvil
  }
}

export function esOscuro(): boolean {
  const a = aparienciaElegida();
  return a === "auto" ? Appearance.getColorScheme() === "dark" : a === "oscuro";
}

/** Guarda la elección y, si cambia lo que se ve, vuelve a abrir la app con los colores nuevos. */
export async function elegirApariencia(nueva: Apariencia) {
  const antes = esOscuro();
  guardarTema(nueva);
  if (esOscuro() !== antes) await reloadAppAsync();
}
