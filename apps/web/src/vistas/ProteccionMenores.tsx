import type { Metadata } from "next";
import { EMAIL_CONTACTO, PaginaPuntos, metadatosPuntos, type Punto } from "@/components/PaginaPuntos";
import { traductor, type Idioma, type T } from "@/i18n";

const RUTA = "/proteccion-menores";

export function metadatosProteccionMenores(idioma: Idioma): Metadata {
  const t = traductor(idioma);
  return metadatosPuntos(idioma, RUTA, t("Protección de menores"), t("Normas de Yagora contra la explotación y el abuso sexual infantil, y cómo denunciar."));
}

// Describe lo que hace la app de verdad (ver supabase/migrations). Google Play
// enlaza esta dirección: si cambia, hay que cambiarla también en Play Console.
function puntos(t: T): Punto[] {
  return [
    {
      titulo: t("Qué está prohibido"),
      texto: t("Cualquier contenido o conducta que sexualice, explote o ponga en peligro a menores: imágenes de abuso sexual infantil, contactar con menores con fines sexuales, el chantaje sexual y la trata."),
    },
    {
      titulo: t("Cómo lo prevenimos"),
      texto: t("Pedimos la fecha de nacimiento y no se puede crear un perfil con menos de 18 años. Si se denuncia que alguien puede ser menor, su perfil puede ocultarse al momento hasta que lo revisemos."),
    },
    {
      titulo: t("Cómo denunciar"),
      texto: t("En la app, pulsa «Denunciar» en el perfil o en el chat de esa persona. También puedes escribir a {email}, aunque no tengas cuenta. Cuéntanos qué has visto, pero no nos envíes imágenes de abuso. Si hay un peligro inmediato, llama al 112 o a la policía.", { email: EMAIL_CONTACTO }),
    },
    {
      titulo: t("Qué hacemos con las denuncias"),
      texto: t("Las revisa una persona. Si se confirma, retiramos el contenido y suspendemos la cuenta. Si hay indicios de abuso sexual infantil, avisamos a las autoridades competentes y cumplimos la ley."),
    },
    {
      titulo: t("Contacto"),
      texto: t("Para cualquier asunto de protección de menores, escribe a {email}.", { email: EMAIL_CONTACTO }),
    },
  ];
}

export function ProteccionMenores({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  return (
    <PaginaPuntos
      idioma={idioma}
      ruta={RUTA}
      titulo={t("Protección de menores")}
      entradilla={t("Yagora es solo para mayores de 18 años. No toleramos ninguna forma de explotación o abuso sexual infantil.")}
      puntos={puntos(t)}
      email={EMAIL_CONTACTO}
      actualizacion={new Date(Date.UTC(2026, 11, 25))}
    />
  );
}
