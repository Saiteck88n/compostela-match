import type { Metadata } from "next";
import { EMAIL_CONTACTO, PaginaPuntos, metadatosPuntos, type Punto } from "@/components/PaginaPuntos";
import { traductor, type Idioma, type T } from "@/i18n";

const RUTA = "/borrar-cuenta";

export function metadatosBorrarCuenta(idioma: Idioma): Metadata {
  const t = traductor(idioma);
  return metadatosPuntos(idioma, RUTA, t("Borrar tu cuenta"), t("Cómo borrar tu cuenta de Yagora y qué pasa con tus datos."));
}

// Describe lo que hace la app de verdad (ver supabase/migrations). Google Play
// enlaza esta dirección: si cambia, hay que cambiarla también en Play Console.
function puntos(t: T): Punto[] {
  return [
    {
      titulo: t("Desde la app"),
      texto: t("Abre Yagora, ve a «Perfil» y, en «Tu cuenta», pulsa «Borrar mi cuenta». Se borra al momento y no se puede deshacer."),
    },
    {
      titulo: t("Por correo"),
      texto: t("Si no puedes entrar en la app, escribe a {email} desde el correo de tu cuenta y pide que la borremos. Respondemos en un mes como máximo.", { email: EMAIL_CONTACTO }),
    },
    {
      titulo: t("Qué se borra"),
      texto: t("Tu correo, tu perfil, tus fotos, tus conexiones, tus mensajes, los grupos que hayas creado y lo que hayas aceptado al registrarte."),
    },
    {
      titulo: t("Qué se guarda y cuánto tiempo"),
      texto: t("Solo lo necesario para proteger a los demás. Si alguien te denunció, la copia de los mensajes denunciados se guarda hasta un año después de resolver la denuncia. Si tu cuenta estaba suspendida, guardamos una huella irreversible de tu correo, no el correo, para que no vuelva a registrarse sin revisión."),
    },
    {
      titulo: t("Borrar solo una parte"),
      texto: t("Sin borrar la cuenta puedes cambiar tu perfil, ocultarte de Descubre o retirar el consentimiento sobre tus creencias. Para borrar otros datos, escríbenos."),
    },
  ];
}

export function BorrarCuenta({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  return (
    <PaginaPuntos
      idioma={idioma}
      ruta={RUTA}
      titulo={t("Borrar tu cuenta")}
      entradilla={t("Puedes borrar tu cuenta de Yagora y sus datos cuando quieras, desde la app o por correo.")}
      puntos={puntos(t)}
      email={EMAIL_CONTACTO}
      actualizacion={new Date(Date.UTC(2026, 11, 25))}
    />
  );
}
