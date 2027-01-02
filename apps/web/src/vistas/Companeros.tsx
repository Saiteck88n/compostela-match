import type { Metadata } from "next";
import Link from "next/link";
import { Cta, CtaCorta } from "@/app/caminos/Cta";
import { Cabecera } from "@/components/Cabecera";
import { Migas } from "@/components/Migas";
import { Preguntas } from "@/components/Preguntas";
import { alternativas, enlace, traductor, type Idioma } from "@/i18n";
import { rutasConEtapas, textosRuta } from "@/lib/caminos";
import { pasos } from "@/lib/portada";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export const RUTA_COMPANEROS = "/companeros";

export function metadatosCompaneros(idioma: Idioma): Metadata {
  const t = traductor(idioma);
  return {
    title: t("Compañeros para hacer el Camino de Santiago · Yagora"),
    description: t(
      "Cómo encontrar compañeros para el Camino de Santiago: gente de tu ruta y tus fechas, qué hablar antes de salir y cómo quedar con seguridad.",
    ),
    alternates: alternativas(idioma, RUTA_COMPANEROS),
  };
}

/** Para quien busca con quién hacer el Camino. Sin cifras de usuarios ni testimonios. */
export function Companeros({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  const h2 = { ...fontDisplay, fontSize: 26, marginTop: 44 };
  const caja = { background: C.card, border: `1px solid ${C.line}` };
  const hablar = [
    { titulo: t("El ritmo"), texto: t("Cuántos kilómetros al día y a qué hora os gusta salir.") },
    { titulo: t("El presupuesto"), texto: t("Albergue público, privado o pensión. Y si cocináis o coméis fuera.") },
    { titulo: t("Los ratos a solas"), texto: t("Caminar juntos no obliga a ir pegados todo el día. Decidlo desde el principio.") },
    { titulo: t("Qué pasa si no encajáis"), texto: t("Acordad que cada uno puede seguir a su ritmo sin dar explicaciones.") },
  ];
  const quedar = [
    t("Hablad unos días por el chat antes de quedar."),
    t("Quedad la primera vez en un sitio con gente, como un albergue o un bar."),
    t("Cuéntale a alguien de confianza con quién vas y por dónde."),
    t("No envíes dinero ni documentos a quien no conoces."),
    t("Si algo no te gusta, vete. En la app puedes bloquear y denunciar."),
  ];
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <Migas idioma={idioma} pasos={[{ nombre: t("Buscar compañeros"), ruta: RUTA_COMPANEROS }]} />
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Cabecera idioma={idioma} ruta={RUTA_COMPANEROS} />
        <h1 style={{ ...fontDisplay, fontSize: "clamp(30px, 5vw, 44px)", marginTop: 28, lineHeight: 1.1 }}>
          {t("Compañeros para hacer el Camino de Santiago")}
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 12 }}>
          {t("Mucha gente empieza el Camino por su cuenta y conoce a otros por el camino. Si prefieres salir ya con alguien, puedes buscarlo antes: lo importante es coincidir en ruta, fechas y ritmo.")}
        </p>
        <CtaCorta idioma={idioma} texto={t("Mira quién sale en tus fechas y por tu ruta.")} />

        <h2 style={h2}>{t("Cómo encontrar compañeros en Yagora")}</h2>
        <ol className="mt-4 grid gap-3 md:grid-cols-3">
          {pasos(t).map((p) => (
            <li key={p.titulo} className="rounded-2xl p-5" style={caja}>
              <h3 style={{ fontWeight: 700 }}>{p.titulo}</h3>
              <p style={{ color: C.textDim, lineHeight: 1.55, marginTop: 6 }}>{p.texto}</p>
            </li>
          ))}
        </ol>
        <p style={{ color: C.textDim, lineHeight: 1.6, marginTop: 12 }}>
          {t("Yagora acaba de empezar y en algunas rutas y fechas aún hay poca gente. Si no ves a nadie, crea un grupo con tu fecha de salida: quien llegue después lo encontrará.")}
        </p>

        <h2 style={h2}>{t("¿Solo o acompañado?")}</h2>
        <p style={{ lineHeight: 1.6, marginTop: 10 }}>
          {t("Solo decides tú el ritmo, las paradas y el plan. Acompañado repartes gastos, te animas en los días malos y tienes a alguien cerca si pasa algo. También puedes mezclar: caminar por tu cuenta y juntarte al final de la etapa.")}
        </p>

        <h2 style={h2}>{t("Qué hablar antes de salir juntos")}</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {hablar.map((x) => (
            <li key={x.titulo} className="rounded-2xl p-5" style={caja}>
              <h3 style={{ fontWeight: 700 }}>{x.titulo}</h3>
              <p style={{ lineHeight: 1.55, marginTop: 6 }}>{x.texto}</p>
            </li>
          ))}
        </ul>

        <h2 style={h2}>{t("Cómo quedar con seguridad")}</h2>
        <ul className="mt-4 grid gap-2" style={{ listStyle: "disc", paddingLeft: 22, lineHeight: 1.6 }}>
          {quedar.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <Link href={enlace(idioma, "/normas")} className="inline-block mt-4 font-bold" style={{ color: C.sky }}>
          {t("Leer las normas de la comunidad")}
        </Link>

        <Preguntas
          idioma={idioma}
          preguntas={[
            {
              titulo: t("¿Es seguro hacer el Camino solo o sola?"),
              texto: t("Mucha gente lo hace por su cuenta, pero ningún viaje está libre de riesgos. Evita caminar de noche, cuéntale a alguien dónde empiezas y dónde acabas cada día y lleva el móvil cargado. En toda la Unión Europea, el teléfono de emergencias es el 112."),
            },
            {
              titulo: t("¿Hay alguna app para encontrar compañeros del Camino?"),
              texto: t("Sí. Yagora es una app gratuita para conocer a gente que hace tu misma ruta en tus mismas fechas. Se usa desde el navegador, en yagora.app."),
            },
          ]}
        />

        <h2 style={h2}>{t("Elige tu ruta")}</h2>
        <EnlacesRutas idioma={idioma} />

        <Cta
          idioma={idioma}
          titulo={t("No hagas el Camino solo (si no quieres)")}
          texto={t("Dinos tu ruta y tu fecha de salida: te enseñamos peregrinos y grupos que coinciden contigo.")}
        />
      </div>
    </main>
  );
}

/** Todas las rutas, como botones pequeños. */
export function EnlacesRutas({ idioma }: { idioma: Idioma }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {rutasConEtapas().map(({ ruta }) => (
        <li key={ruta.id}>
          <Link
            href={enlace(idioma, `/caminos/${ruta.id}`)}
            className="inline-block rounded-full px-4 py-2 active:translate-y-px"
            style={{ background: C.card, border: `1px solid ${C.line}`, fontWeight: 700, fontSize: 14 }}
          >
            {textosRuta(idioma, ruta).nombre}
          </Link>
        </li>
      ))}
    </ul>
  );
}
