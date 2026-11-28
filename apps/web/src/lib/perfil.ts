import { PERFIL_VACIO } from "@compostela/core";
import type { PerfilUsuario } from "@compostela/core";

/**
 * Persistencia y foto del perfil en la versión web. Los catálogos y reglas del
 * perfil viven en @compostela/core para compartirlos con la app móvil.
 */

// ---------- Persistencia ----------

/**
 * Mientras no haya backend el perfil vive en el navegador. La versión va en la
 * clave: si algún día cambia la forma del perfil, los viejos se ignoran solos en
 * lugar de romper la app.
 */
const CLAVE = "compostela-match:perfil:v1";

/**
 * El perfil se expone como un "store" externo para poder leerlo con
 * useSyncExternalStore. Así la página no necesita leer localStorage dentro de un
 * efecto (que provocaría renders en cascada) ni arriesgar un desajuste de
 * hidratación entre servidor y navegador.
 */
const oyentes = new Set<() => void>();

/** Cacheamos el texto crudo para devolver siempre la MISMA referencia si no cambió. */
let brutoCache: string | null = null;
let perfilCache: PerfilUsuario | null = null;

function avisar() {
  for (const fn of oyentes) fn();
}

export function suscribirPerfil(fn: () => void): () => void {
  oyentes.add(fn);
  return () => {
    oyentes.delete(fn);
  };
}

/** Snapshot en el navegador. */
export function leerPerfil(): PerfilUsuario | null {
  try {
    const bruto = window.localStorage.getItem(CLAVE);
    if (bruto !== brutoCache) {
      brutoCache = bruto;
      // Modo privado, cuota llena o JSON corrupto: usuario nuevo.
      perfilCache = bruto
        ? { ...PERFIL_VACIO, ...(JSON.parse(bruto) as PerfilUsuario) }
        : null;
    }
    return perfilCache;
  } catch {
    return null;
  }
}

/**
 * Snapshot en el servidor: `undefined` significa "todavía no se sabe". Evita
 * que a un usuario con perfil le parpadee la pantalla de bienvenida.
 */
export function leerPerfilServidor(): undefined {
  return undefined;
}

export function guardarPerfil(perfil: PerfilUsuario): boolean {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(perfil));
    avisar();
    return true;
  } catch {
    return false;
  }
}

export function borrarPerfil() {
  try {
    window.localStorage.removeItem(CLAVE);
    avisar();
  } catch {
    // Si no se puede borrar, no hay nada que hacer desde aquí.
  }
}

// ---------- Foto ----------

const FOTO_LADO_MAX = 512;
const FOTO_CALIDAD = 0.82;
/** Límite del archivo original, antes de reducirlo. */
export const FOTO_BYTES_MAX = 15 * 1024 * 1024;

/**
 * Convierte la foto elegida en un cuadrado de 512px como data URL. Reducirla es
 * imprescindible: una foto de móvil son varios MB y el almacenamiento del
 * navegador ronda los 5 MB en total.
 */
export function fotoDesdeArchivo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Ese archivo no es una imagen."));
      return;
    }
    if (file.size > FOTO_BYTES_MAX) {
      reject(new Error("La imagen es demasiado grande."));
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      // Recorte cuadrado centrado, para que todos los avatares encajen igual.
      const lado = Math.min(img.width, img.height);
      const sx = (img.width - lado) / 2;
      const sy = (img.height - lado) / 2;

      const canvas = document.createElement("canvas");
      canvas.width = FOTO_LADO_MAX;
      canvas.height = FOTO_LADO_MAX;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("No se pudo procesar la imagen."));
        return;
      }
      ctx.drawImage(img, sx, sy, lado, lado, 0, 0, FOTO_LADO_MAX, FOTO_LADO_MAX);
      resolve(canvas.toDataURL("image/jpeg", FOTO_CALIDAD));
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo leer la imagen."));
    };

    img.src = url;
  });
}
