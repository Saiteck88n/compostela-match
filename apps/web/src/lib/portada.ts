import { etapasDeRuta, HABITANTES_FRANCES, perfilAlturas } from "@compostela/core";
import { Footprints, MessageCircle, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { T } from "@/i18n";
import type { DatosCamino } from "./dibujo-camino";
import { FOTOS_PUEBLOS } from "./fotos-pueblos";

/** Textos de la portada, compartidos por los dos temas (ver PortadaFlecha). */
export function pasos(t: T): { icono: LucideIcon; titulo: string; texto: string }[] {
  return [
    {
      icono: Footprints,
      titulo: t("Cuéntanos tu Camino"),
      texto: t("Ruta, fecha, ritmo e idiomas. Entras con tu email, sin contraseñas."),
    },
    {
      icono: Users,
      titulo: t("Descubre con quién coincides"),
      texto: t(
        "Ves quién sale tus mismas semanas. Si los dos queréis, conectáis.",
      ),
    },
    {
      icono: MessageCircle,
      titulo: t("Hablad y organizaos"),
      texto: t("Chatea o únete a un grupo con plazas libres."),
    },
  ];
}

export function seguridad(t: T): string[] {
  return [
    t("Solo personas mayores de 18 años."),
    t("Solo os escribís si los dos habéis dicho que sí."),
    t("Tu ubicación exacta no sale de tu móvil."),
    t("Bloquea o denuncia."),
    t("Tus datos son tuyos: descárgalos o bórralos cuando quieras."),
  ];
}

const FRANCES = etapasDeRuta("frances");

/** El perfil del Camino Francés, redondeado para que la página pese poco. */
export function datosCamino(): DatosCamino {
  const pueblos = [0];
  for (const e of FRANCES) pueblos.push(Math.round((pueblos[pueblos.length - 1] + e.km) * 10) / 10);
  const puntos = perfilAlturas(FRANCES)?.trozos.flat() ?? [];
  return { alturas: puntos.map((p) => [Math.round(p.km * 10) / 10, Math.round(p.alt)]), pueblos, habitantes: [0, ...FRANCES.map((e) => HABITANTES_FRANCES[e.to])] };
}

export type GloboPueblo = { pueblo: string; foto: string; km: number };

/** Los pueblos con foto y el kilómetro por el que se pasa. */
export function globosCamino(): GloboPueblo[] {
  const { pueblos } = datosCamino();
  return FOTOS_PUEBLOS.flatMap((f) => {
    const i = f.pueblo === FRANCES[0].from ? 0 : FRANCES.findIndex((e) => e.to === f.pueblo) + 1;
    return i || f.pueblo === FRANCES[0].from ? [{ pueblo: f.pueblo, foto: f.archivo, km: pueblos[i] }] : [];
  });
}

/** Lo que se lee al pasar por la salida, por cada etapa y al llegar. */
export function lugaresCamino(t: T): string[] {
  return [
    t("Salida: {pueblo}", { pueblo: FRANCES[0].from }),
    ...FRANCES.map((e, i) => (i === FRANCES.length - 1 ? e.to : t("Etapa {n}, hacia {pueblo}", { n: e.orden, pueblo: e.to }))),
  ];
}
