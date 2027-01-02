import type { Metadata } from "next";
import { Ficha } from "@/components/Ficha";
import { Migas } from "@/components/Migas";
import { EMAIL_CONTACTO, PaginaPuntos, metadatosPuntos } from "@/components/PaginaPuntos";
import { traductor, type Idioma, type T } from "@/i18n";
import { fichaPreguntas, fichaYagora, type Pregunta } from "@/lib/fichas";

export const RUTA_QUE_ES = "/que-es-yagora";

export const queEs = (t: T) =>
  t("Yagora es una app gratuita para encontrar con quién hacer el Camino de Santiago: personas y grupos de tu misma ruta, que salen en tus mismas fechas y caminan a tu ritmo.");

export function puntosQueEs(t: T): Pregunta[] {
  return [
    {
      titulo: t("¿Para quién es Yagora?"),
      texto: t("Para mayores de 18 años que van a hacer el Camino a pie o en bici y quieren ir acompañados, todo el recorrido o solo a ratos."),
    },
    {
      titulo: t("¿Cómo funciona Yagora?"),
      texto: t("Cuentas tu ruta, tu fecha de salida, tu ritmo y tus idiomas. Ves quién coincide contigo y, si los dos queréis, podéis hablar. También puedes crear un grupo o unirte a uno con plazas libres."),
    },
    {
      titulo: t("¿Cuánto cuesta Yagora?"),
      texto: t("Ahora mismo es gratis y no tiene anuncios. Está en fase de pruebas y en algunas rutas y fechas aún hay poca gente."),
    },
    {
      titulo: t("¿Dónde se usa?"),
      texto: t("En el navegador del móvil o del ordenador, en yagora.app, sin instalar nada. La app para Android está en pruebas."),
    },
    {
      titulo: t("¿En qué idiomas está?"),
      texto: t("En español, inglés, francés, italiano, alemán, portugués, chino, coreano y japonés."),
    },
    {
      titulo: t("¿De dónde salen los datos de las rutas?"),
      texto: t("Los kilómetros son la suma de nuestras etapas de referencia. El recorrido viene de OpenStreetMap y las alturas, de Mapzen, USGS y Copernicus. Son aproximados. Los requisitos de la Compostela vienen de la Oficina del Peregrino."),
    },
    {
      titulo: t("¿Quién está detrás de Yagora?"),
      texto: t("Yagora es un proyecto independiente. No es una web oficial del Camino ni pertenece a la Oficina del Peregrino ni a ninguna administración."),
    },
  ];
}

export function metadatosQueEs(idioma: Idioma): Metadata {
  const t = traductor(idioma);
  return metadatosPuntos(idioma, RUTA_QUE_ES, t("Qué es Yagora"), queEs(t));
}

export function QueEs({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  const puntos = puntosQueEs(t);
  return (
    <>
      <Migas idioma={idioma} pasos={[{ nombre: t("Qué es Yagora"), ruta: RUTA_QUE_ES }]} />
      <Ficha datos={fichaYagora(idioma, queEs(t))} />
      <Ficha datos={fichaPreguntas(puntos, idioma)} />
      <PaginaPuntos
        idioma={idioma}
        ruta={RUTA_QUE_ES}
        titulo={t("Qué es Yagora")}
        entradilla={queEs(t)}
        puntos={puntos}
        email={EMAIL_CONTACTO}
        actualizacion={new Date("2027-01-02T00:00:00Z")}
      />
    </>
  );
}
