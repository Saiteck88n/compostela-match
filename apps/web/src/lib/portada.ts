import { Footprints, MessageCircle, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";

/** Textos de la portada, compartidos por los dos temas (ver PortadaFlecha y PortadaClasica). */
export const PASOS: { icono: LucideIcon; titulo: string; texto: string }[] = [
  {
    icono: Footprints,
    titulo: "Cuéntanos tu Camino",
    texto: "Ruta, fecha de salida, si vas a pie o en bici, tu ritmo e idiomas. Entras con tu email, sin contraseñas.",
  },
  {
    icono: Users,
    titulo: "Descubre con quién coincides",
    texto: "Te enseñamos peregrinos de tu misma ruta y cuántas semanas coincidís. Si los dos elegís «Caminar juntos», conectáis.",
  },
  {
    icono: MessageCircle,
    titulo: "Hablad y organizaos",
    texto: "Chatea con tus conexiones o únete a un grupo con plazas para ir acompañado desde la primera etapa.",
  },
];

export const SEGURIDAD = [
  "Solo mayores de 18 años, con fecha de nacimiento.",
  "Quien no es tu conexión ve tu tramo de edad y la semana de salida, nunca el día ni tu email.",
  "Tu ubicación exacta no sale de tu móvil: a los demás solo les decimos en qué etapa estás, y si tú quieres.",
  "Bloquea o denuncia en un toque. Un posible menor se oculta al momento.",
  "Descarga o borra todos tus datos desde tu perfil.",
];
