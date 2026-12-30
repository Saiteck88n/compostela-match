import { tr } from "./i18n";
import { PERFIL_VACIO } from "./catalogos";
import type { PerfilUsuario } from "./types";

/**
 * Fila de `public.perfiles` tal y como la guarda Supabase. Los nombres siguen
 * la base de datos (snake_case); la app trabaja con `PerfilUsuario`.
 */
export type PerfilFila = {
  id: string;
  usuario: string;
  edad: number;
  fecha_nacimiento: string | null;
  genero: PerfilUsuario["genero"];
  foto_path: string | null;
  descripcion: string;
  idiomas: PerfilUsuario["idiomas"];
  origen: string;
  modo: PerfilUsuario["modo"];
  ritmo: PerfilUsuario["ritmo"];
  dias: number;
  fecha_inicio: string | null;
  ruta_id: string;
  etapa: number;
  alojamiento: PerfilUsuario["alojamiento"];
  motivo: PerfilUsuario["motivo"];
  sociabilidad: PerfilUsuario["sociabilidad"];
  madrugar: PerfilUsuario["madrugar"];
  noche: PerfilUsuario["noche"];
  paradas: PerfilUsuario["paradas"];
  busca: PerfilUsuario["busca"];
  visible: boolean;
  confirmar_lectura: boolean;
  aviso_mensajes?: boolean;
  aviso_grupos?: boolean;
  aviso_conexiones?: boolean;
  aviso_actividad?: boolean;
  solo_mujeres?: boolean;
  en_filtro_genero?: boolean | null;
};

/**
 * Lo que guarda la app con el perfil (sin id ni fechas de control). La elección
 * del filtro por género va aparte: el guardado automático de otro móvil con el
 * perfil sin actualizar no puede deshacer un «no quiero salir».
 */
export type PerfilEscritura = Omit<PerfilFila, "id" | "en_filtro_genero">;

/**
 * Ruta de una foto nueva dentro del bucket privado `fotos`. El nombre es
 * aleatorio en cada subida: así un enlace a una foto antigua nunca sirve la
 * nueva. `nombre` solo admite letras, números, guion y guion bajo.
 */
export function rutaFotoPerfil(usuarioId: string, nombre: string): string {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(nombre)) throw new Error("Nombre de foto no válido");
  return `${usuarioId}/${nombre}.jpg`;
}

/**
 * Convierte el perfil de la app en columnas de la base de datos. La foto no
 * viaja aquí: se sube aparte a Storage y se guarda solo su ruta.
 */
export function perfilAFila(p: PerfilUsuario, fotoPath: string | null): PerfilEscritura {
  return {
    usuario: p.usuario,
    edad: p.edad,
    fecha_nacimiento: p.fechaNacimiento || null,
    genero: p.genero,
    foto_path: fotoPath,
    descripcion: p.descripcion,
    idiomas: p.idiomas,
    origen: p.origen,
    modo: p.modo,
    ritmo: p.ritmo,
    dias: p.dias,
    fecha_inicio: p.fechaInicio || null,
    ruta_id: p.rutaId,
    etapa: p.etapa,
    alojamiento: p.alojamiento,
    motivo: p.motivo,
    sociabilidad: p.sociabilidad,
    madrugar: p.madrugar,
    noche: p.noche,
    paradas: p.paradas,
    busca: p.busca,
    visible: p.visible,
    confirmar_lectura: p.confirmarLectura,
    aviso_mensajes: p.avisoMensajes,
    aviso_grupos: p.avisoGrupos,
    aviso_conexiones: p.avisoConexiones,
    aviso_actividad: p.avisoActividad,
    solo_mujeres: p.soloMujeres,
  };
}

/**
 * Convierte una fila en el perfil de la app. `foto` es lo que la app pueda
 * mostrar (una URL firmada o un data URL en caché); vacío si no hay.
 */
export function filaAPerfil(f: PerfilFila, foto = ""): PerfilUsuario {
  return {
    ...PERFIL_VACIO,
    usuario: f.usuario,
    edad: f.edad,
    fechaNacimiento: f.fecha_nacimiento ?? "",
    genero: f.genero,
    foto,
    descripcion: f.descripcion,
    idiomas: f.idiomas,
    origen: f.origen,
    modo: f.modo,
    ritmo: f.ritmo,
    dias: f.dias,
    fechaInicio: f.fecha_inicio ?? "",
    rutaId: f.ruta_id,
    etapa: f.etapa,
    alojamiento: f.alojamiento,
    motivo: f.motivo,
    sociabilidad: f.sociabilidad,
    madrugar: f.madrugar,
    noche: f.noche,
    paradas: f.paradas,
    busca: f.busca,
    visible: f.visible,
    confirmarLectura: f.confirmar_lectura ?? true,
    avisoMensajes: f.aviso_mensajes ?? true,
    avisoGrupos: f.aviso_grupos ?? true,
    avisoConexiones: f.aviso_conexiones ?? true,
    avisoActividad: f.aviso_actividad ?? true,
    soloMujeres: f.solo_mujeres ?? false,
    enFiltroGenero: f.en_filtro_genero ?? null,
  };
}

// ---------- Consentimientos ----------

/** Fotos de más en el perfil, además de la principal (lo mismo que admite la base de datos). */
export const MAX_FOTOS_EXTRA = 3;

/** Versión vigente de los textos legales. Subirla obliga a aceptar de nuevo. */
export const VERSION_LEGAL = "2026-11";

export type TipoConsentimiento = "terminos" | "privacidad" | "datos_sensibles";

/** El motivo "espiritual" es un dato de categoría especial (RGPD art. 9). */
export function motivoEsSensible(motivo: PerfilUsuario["motivo"]): boolean {
  return motivo === "espiritual";
}

// ---------- Errores ----------

/**
 * Traduce los errores de la base de datos a mensajes para el usuario. Nunca
 * se muestra el error técnico: puede revelar detalles internos.
 */
export function mensajeErrorPerfil(codigo: string | undefined): string {
  switch (codigo) {
    case "23505":
      return tr("Ese nombre de usuario (o uno casi igual) ya está cogido. Prueba con otro.");
    case "23514":
      return tr("Algún dato no es válido. Revisa el perfil.");
    case "42501":
      return tr("No tienes permiso para hacer eso. Vuelve a iniciar sesión.");
    default:
      return tr("No se ha podido guardar. Comprueba tu conexión e inténtalo de nuevo.");
  }
}
