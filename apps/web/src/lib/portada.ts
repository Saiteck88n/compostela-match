import { Footprints, MessageCircle, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { T } from "@/i18n";

/** Textos de la portada, compartidos por los dos temas (ver PortadaFlecha y PortadaClasica). */
export function pasos(t: T): { icono: LucideIcon; titulo: string; texto: string }[] {
  return [
    {
      icono: Footprints,
      titulo: t("Cuéntanos tu Camino"),
      texto: t("Ruta, fecha de salida, si vas a pie o en bici, tu ritmo e idiomas. Entras con tu email, sin contraseñas."),
    },
    {
      icono: Users,
      titulo: t("Descubre con quién coincides"),
      texto: t(
        "Te enseñamos peregrinos de tu misma ruta y cuántas semanas coincidís. Si los dos elegís «Caminar juntos», conectáis.",
      ),
    },
    {
      icono: MessageCircle,
      titulo: t("Hablad y organizaos"),
      texto: t("Chatea con tus conexiones o únete a un grupo con plazas para ir acompañado desde la primera etapa."),
    },
  ];
}

export function seguridad(t: T): string[] {
  return [
    t("Solo mayores de 18 años, con fecha de nacimiento."),
    t("Quien no es tu conexión ve tu tramo de edad y la semana de salida, nunca el día ni tu email."),
    t("Tu ubicación exacta no sale de tu móvil: a los demás solo les decimos en qué etapa estás, y si tú quieres."),
    t("Bloquea o denuncia en un toque. Un posible menor se oculta al momento."),
    t("Descarga o borra todos tus datos desde tu perfil."),
  ];
}
