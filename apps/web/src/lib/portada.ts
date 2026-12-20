import { Footprints, MessageCircle, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { T } from "@/i18n";

/** Textos de la portada, compartidos por los dos temas (ver PortadaFlecha y PortadaClasica). */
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
    t("Solo mayores de 18 años."),
    t("Nadie ve tu email ni el día exacto de tu salida."),
    t("Tu ubicación exacta no sale de tu móvil."),
    t("Bloquea o denuncia en un toque."),
    t("Descarga o borra tus datos cuando quieras."),
  ];
}
