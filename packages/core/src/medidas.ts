import { tr } from "./i18n";

/**
 * Lo que moderación oculta o quita, contado a quien lo sufre: qué, por qué, si
 * ya lo ha decidido una persona y si puede reclamar. Nunca quién denunció.
 */
export type Medida = {
  id: number;
  tipo: "perfil" | "fotos";
  motivo: string;
  estado: "provisional" | "firme" | "levantada";
  /** Solo el día (AAAA-MM-DD). */
  desde: string;
  recurso_estado: "pendiente" | "aceptado" | "rechazado" | null;
  respuesta: string | null;
};

export const MAX_RECLAMACION = 1000;

/** El motivo, dicho a quien ha sido denunciado. */
export function motivoMedida(motivo: string): string {
  switch (motivo) {
    case "menor": return tr("Puede ser una cuenta de un menor de edad");
    case "acoso": return tr("Acoso o insistencia");
    case "contenido_sexual": return tr("Contenido sexual o violento");
    case "suplantacion": return tr("Perfil falso");
    case "spam": return tr("Publicidad o estafa");
    case "peligro": return tr("Comportamiento que puede poner en peligro a otras personas");
    case "cuenta_anterior": return tr("Este correo ya tuvo una cuenta cerrada por incumplir las normas");
    default: return tr("Puede incumplir las normas de la comunidad");
  }
}

/** Título y explicación de una medida. */
export function textoMedida(m: Pick<Medida, "tipo" | "estado" | "motivo">): { titulo: string; texto: string } {
  const perfil = m.tipo === "perfil";
  if (m.estado === "levantada") {
    return {
      titulo: tr("Hemos aceptado tu reclamación"),
      texto: perfil ? tr("Tu perfil vuelve a verse con normalidad.") : tr("Tus fotos no incumplían las normas. Si falta alguna, puedes volver a subirla."),
    };
  }
  if (m.estado === "firme") {
    return perfil
      ? { titulo: tr("Hemos ocultado tu perfil"), texto: tr("Nadie te ve en Descubre, conexiones ni grupos. Lo ha decidido una persona del equipo tras revisarlo.") }
      : { titulo: tr("Hemos quitado alguna de tus fotos"), texto: tr("Lo ha decidido una persona del equipo tras revisarlas.") };
  }
  const aun = m.motivo === "cuenta_anterior"
    ? tr("Se ha hecho de forma automática. Lo revisará una persona del equipo.")
    : tr("Se ha hecho de forma automática tras una denuncia, que puede no ser cierta. Lo revisará una persona del equipo.");
  return perfil
    ? { titulo: tr("Tu perfil está oculto mientras lo revisamos"), texto: `${tr("Nadie te ve en Descubre, conexiones ni grupos.")} ${aun}` }
    : { titulo: tr("Tus fotos están ocultas mientras las revisamos"), texto: aun };
}

/** Cada decisión se puede reclamar una vez. */
export function puedeReclamar(m: Pick<Medida, "estado" | "recurso_estado">): boolean {
  return m.estado !== "levantada" && m.recurso_estado === null;
}

/** Cómo va una denuncia, para quien la puso. */
export function estadoDenuncia(estado: string): string {
  if (estado === "confirmada") return tr("Revisada: hemos tomado medidas");
  if (estado === "descartada") return tr("Revisada: no hemos visto que incumpla las normas");
  return tr("Por revisar");
}
