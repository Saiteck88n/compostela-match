import type { Metadata } from "next";
import Link from "next/link";
import { type Idioma, IDIOMAS_LEGALES, soloEn, traductor } from "@/i18n";
import { PaginaLegal, textoResponsable, type Seccion } from "@/components/PaginaLegal";
import { C } from "@/lib/tokens";
import { ENTRADILLA_EN, SECCIONES_EN } from "./terminos-en";

/** El texto legal está en español y en inglés; título y descripción, en todos los idiomas. */
export function metadatosTerminos(idioma: Idioma): Metadata {
  const t = traductor(idioma);
  return {
    title: t("Términos de uso · Yagora"),
    description: t("Las condiciones para usar Yagora."),
    ...soloEn(IDIOMAS_LEGALES, idioma, "/terminos"),
  };
}

// Si cambia algo, se cambia también en terminos-en.tsx.
export const SECCIONES: Seccion[] = [
  {
    titulo: "Qué es Yagora",
    contenido: (
      <p>
        Una app gratuita para encontrar con quién hacer el Camino de Santiago, a pie o en bicicleta. Está en fase de
        pruebas: puede cambiar, fallar o dejar de estar disponible, y en esta fase los datos de prueba podrían
        borrarse.
      </p>
    ),
  },
  {
    titulo: "Quién puede usarla",
    contenido: (
      <p>
        Personas mayores de 18 años que acepten estos términos, la{" "}
        <Link href="/privacidad" style={{ color: C.sky }}>política de privacidad</Link> y las{" "}
        <Link href="/normas" style={{ color: C.sky }}>normas de la comunidad</Link>. Una cuenta por persona.
      </p>
    ),
  },
  {
    titulo: "Tu cuenta y tu contenido",
    contenido: (
      <>
        <p>
          Eres responsable de lo que publicas: foto, descripción y mensajes. Tienen que ser tuyos y cumplir las
          normas.
        </p>
        <p className="mt-2">
          Sigue siendo tuyo. Solo nos das permiso para guardarlo y mostrarlo dentro de la app a quien corresponda,
          mientras no lo borres.
        </p>
      </>
    ),
  },
  {
    titulo: "Moderación",
    contenido: (
      <>
      <p>
        Revisamos las denuncias. Podemos ocultar perfiles, borrar contenido o cerrar cuentas que incumplan las
        normas. Si alguien denuncia que un perfil puede ser de un menor, se oculta al momento hasta revisarlo. Si
        denuncia fotos sexuales o violentas, pueden dejar de verse hasta revisarlas; si se confirma, las quitamos.
        También se oculta un perfil al momento si lo denuncian varias personas distintas que han tenido contacto con él.
      </p>
      <p className="mt-2">
        Si ocultamos tu perfil o tus fotos, te decimos en la app el motivo, desde cuándo y si ha sido automático o lo ha
        decidido una persona. No te decimos quién te ha denunciado. Si no estás de acuerdo, puedes reclamar en la misma
        app durante los seis meses siguientes: lo revisa una persona y te responde ahí. También puedes acudir a los
        tribunales. Si denuncias a alguien, en tu perfil verás cuándo se ha revisado. Las denuncias falsas a propósito
        incumplen las normas.
      </p>
      </>
    ),
  },
  {
    titulo: "Encuentros en persona",
    contenido: (
      <p>
        No verificamos la identidad de nadie ni organizamos los encuentros. Cada persona decide con quién camina y
        es responsable de su seguridad. Sigue los consejos de las normas: queda en sitios públicos, cuéntale a
        alguien de confianza con quién vas y, en una emergencia, llama al 112.
      </p>
    ),
  },
  {
    titulo: "Enlaces a otros sitios",
    contenido: (
      <p>
        Los enlaces para dormir y comer llevan a Google Maps y Booking. Son servicios de terceros con sus propias
        condiciones, y no somos responsables de sus contenidos ni de sus reservas.
      </p>
    ),
  },
  {
    titulo: "Darte de baja",
    contenido: (
      <p>
        Puedes borrar tu cuenta cuando quieras desde Perfil → Tu cuenta. Se borra todo tu contenido, salvo la copia de
        los mensajes tuyos que otra persona haya denunciado, que se guarda sin tu cuenta el tiempo que indica la
        política de privacidad.
      </p>
    ),
  },
  {
    titulo: "Cambios y ley aplicable",
    contenido: (
      <p>
        Si cambiamos estos términos, te lo avisaremos en la app antes de que se apliquen. Se rigen por la ley
        española. Si eres consumidor, puedes reclamar ante los tribunales de tu domicilio.
      </p>
    ),
  },
  {
    titulo: "Contacto",
    contenido: <p>{textoResponsable()}</p>,
  },
];

export function Terminos({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  const en = idioma === "en";
  return (
    <PaginaLegal
      idioma={idioma}
      ruta="/terminos"
      titulo={t("Términos de uso")}
      idiomaTexto={en ? "en" : "es"}
      entradilla={en ? ENTRADILLA_EN : <p>Las condiciones para usar Yagora, sin letra pequeña.</p>}
      secciones={en ? SECCIONES_EN : SECCIONES}
    />
  );
}
