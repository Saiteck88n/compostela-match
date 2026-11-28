import { PERFIL_VACIO, type PerfilUsuario } from "@compostela/core";

/**
 * Perfil del usuario en el móvil. Mientras no haya backend vive en el
 * dispositivo (AsyncStorage). La clave lleva versión, igual que en la web: si
 * cambia la forma del perfil, los antiguos se ignoran en vez de romper la app.
 */
export const CLAVE_PERFIL = "compostela-match:perfil:v1";

/** Convierte lo guardado en un perfil válido, o null si no hay o está corrupto. */
export function parsearPerfil(bruto: string | null): PerfilUsuario | null {
  if (!bruto) return null;
  try {
    const datos: unknown = JSON.parse(bruto);
    if (!datos || typeof datos !== "object" || Array.isArray(datos)) return null;
    return { ...PERFIL_VACIO, ...(datos as Partial<PerfilUsuario>) };
  } catch {
    return null;
  }
}
