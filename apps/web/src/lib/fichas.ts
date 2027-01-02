import { WEB_PUBLICA, perfilAlturas, type Ruta, type Stage } from "@compostela/core";
import { IDIOMAS, localeDe, type Idioma, type T } from "@/i18n";
import { formatKm } from "./caminos";
import { dias, ultimosCien } from "./planificar";

export type Pregunta = { titulo: string; texto: string };

const ID = `${WEB_PUBLICA}/#yagora`;

/** Qué es Yagora. Solo hechos: sin valoraciones ni número de usuarios. */
export function fichaYagora(idioma: Idioma, descripcion: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": ID, name: "Yagora", url: WEB_PUBLICA, logo: `${WEB_PUBLICA}/icon.svg` },
      { "@type": "WebSite", name: "Yagora", url: WEB_PUBLICA, inLanguage: localeDe(idioma), publisher: { "@id": ID } },
      {
        "@type": "WebApplication",
        name: "Yagora",
        url: "https://yagora.app",
        description: descripcion,
        applicationCategory: "TravelApplication",
        operatingSystem: "Web",
        inLanguage: IDIOMAS.map((i) => i.locale),
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
        publisher: { "@id": ID },
      },
    ],
  };
}

export function fichaPreguntas(preguntas: Pregunta[], idioma: Idioma) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: localeDe(idioma),
    mainEntity: preguntas.map((p) => ({
      "@type": "Question",
      name: p.titulo,
      acceptedAnswer: { "@type": "Answer", text: p.texto },
    })),
  };
}

/** Lo primero que pregunta cualquiera: cuántos kilómetros y cuántos días. */
export function resumenRuta(t: T, idioma: Idioma, ruta: Ruta, etapas: Stage[]): string[] {
  return [
    t("Son unos {km} km desde {desde}, repartidos en {n} etapas de referencia.", {
      km: formatKm(ruta.km, idioma),
      desde: etapas[0].from,
      n: etapas.length,
    }),
    t("Andando 25 km al día se tarda unos {a25} días; con 20 km al día, unos {a20}. Sin contar descansos.", {
      a25: dias(ruta.km, 25),
      a20: dias(ruta.km, 20),
    }),
  ];
}

/** Preguntas de una ruta, contestadas con los datos de nuestras etapas. */
export function preguntasRuta(t: T, idioma: Idioma, nombre: string, ruta: Ruta, etapas: Stage[]): Pregunta[] {
  const lista: Pregunta[] = [];
  const perfil = perfilAlturas(etapas);
  const larga = etapas.reduce((a, b) => (b.km > a.km ? b : a));
  const metros = (n: number) => formatKm(Math.round(n / 10) * 10, idioma);
  if (perfil && perfil.sube !== null)
    lista.push({
      titulo: t("{ruta}: ¿cuánto se sube?", { ruta: nombre }),
      texto: t(
        "En total se suben unos {sube} m y el punto más alto está a unos {max} m. La etapa más larga es {desde} – {hasta}, con {km} km.",
        { sube: metros(perfil.sube), max: metros(perfil.max), desde: larga.from, hasta: larga.to, km: formatKm(larga.km, idioma) },
      ),
    });
  // La de Finisterre sale de Santiago: no da derecho a la Compostela.
  if (etapas[etapas.length - 1].to.startsWith("Santiago")) {
    const final = ultimosCien().find((u) => u.ruta.id === ruta.id);
    const requisitos = t(
      "Llegar a Santiago tras al menos 100 km seguidos a pie o a caballo, o 200 km en bici, por un mismo camino oficial y con al menos dos sellos al día en ese tramo. La da la Oficina del Peregrino.",
    );
    const desdeDonde = final
      ? t("Según nuestras etapas, los últimos 100 km a pie empiezan en {pueblo}: {km} km en {n} etapas.", {
          pueblo: final.etapas[0].from,
          km: formatKm(final.km, idioma),
          n: final.etapas.length,
        })
      : "";
    lista.push({
      titulo: t("{ruta}: ¿qué hace falta para conseguir la Compostela?", { ruta: nombre }),
      texto: [requisitos, desdeDonde].filter(Boolean).join(" "),
    });
  }
  lista.push({
    titulo: t("{ruta}: ¿cómo encuentro compañeros?", { ruta: nombre }),
    texto: t(
      "En Yagora ves peregrinos de esta ruta que salen las mismas semanas que tú, a pie o en bici y a tu ritmo, y grupos con plazas. Si los dos queréis caminar juntos, conectáis y podéis hablar.",
    ),
  });
  return lista;
}
