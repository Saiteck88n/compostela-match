import type { Metadata } from "next";
import Link from "next/link";
import { Cta } from "@/app/caminos/Cta";
import { Cabecera } from "@/components/Cabecera";
import { alternativas, enlace, traductor, type Idioma } from "@/i18n";
import { formatKm, rutasConEtapas, textosRuta } from "@/lib/caminos";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export function metadatosCaminos(idioma: Idioma): Metadata {
  const t = traductor(idioma);
  return {
    title: t("Caminos de Santiago: rutas, etapas y con quién hacerlos · Yagora"),
    description: t(
      "Todas las rutas del Camino de Santiago con sus etapas y kilómetros. Encuentra peregrinos que salen en tus fechas y caminan a tu ritmo.",
    ),
    alternates: alternativas(idioma, "/caminos"),
  };
}

export function Caminos({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Cabecera idioma={idioma} ruta="/caminos" volver={{ href: enlace(idioma, "/"), texto: "Yagora" }} />
        <h1 style={{ ...fontDisplay, fontSize: "clamp(30px, 5vw, 44px)", marginTop: 14, lineHeight: 1.1 }}>
          {t("Los Caminos de Santiago y sus etapas")}
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 12, color: C.textDim }}>
          {t("Elige tu ruta para ver sus etapas, los kilómetros de cada una y cómo encontrar con quién caminarla.")}
        </p>
        <ul className="grid gap-4 md:grid-cols-2 mt-8">
          {rutasConEtapas().map(({ ruta, etapas }) => {
            const r = textosRuta(idioma, ruta);
            return (
              <li key={ruta.id}>
                <Link
                  href={enlace(idioma, `/caminos/${ruta.id}`)}
                  className="block rounded-2xl p-5 h-full transition-transform hover:-translate-y-0.5"
                  style={{ background: C.card, border: `1px solid ${C.line}` }}
                >
                  <h2 style={{ ...fontDisplay, fontSize: 21 }}>{r.nombre}</h2>
                  <p style={{ color: C.textDim, fontSize: 14, marginTop: 4 }}>
                    {t("Desde {desde} · {km} km · {n} etapas", {
                      desde: ruta.desde,
                      km: formatKm(ruta.km, idioma),
                      n: etapas.length,
                    })}
                  </p>
                  <p style={{ marginTop: 8, lineHeight: 1.5 }}>{r.descripcion}</p>
                </Link>
              </li>
            );
          })}
        </ul>
        <Cta
          idioma={idioma}
          titulo={t("No hagas el Camino solo (si no quieres)")}
          texto={t("Dinos tu ruta y tu fecha de salida: te enseñamos peregrinos y grupos que coinciden contigo.")}
        />
      </div>
    </main>
  );
}
