import type { Metadata } from "next";
import Link from "next/link";
import { Cta } from "@/app/caminos/Cta";
import { Cabecera } from "@/components/Cabecera";
import { Datos } from "@/components/Datos";
import { alternativas, enlace, traductor, type Idioma } from "@/i18n";
import { formatKm, rutasConEtapas, textosRuta } from "@/lib/caminos";
import { RUTA_PLANIFICAR } from "@/vistas/Planificar";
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
        <Cabecera idioma={idioma} ruta="/caminos" />
        <h1 style={{ ...fontDisplay, fontSize: "clamp(30px, 5vw, 44px)", marginTop: 28, lineHeight: 1.1 }}>
          {t("Los Caminos de Santiago y sus etapas")}
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 12, color: C.textDim }}>
          {t("Elige tu ruta para ver sus etapas, los kilómetros de cada una y cómo encontrar con quién caminarla.")}
        </p>
        <Link href={enlace(idioma, RUTA_PLANIFICAR)} className="inline-block mt-4 font-bold" style={{ color: C.sky }}>
          {t("Compara las rutas y calcula los días")}
        </Link>
        <ul className="grid gap-4 md:grid-cols-2 mt-8">
          {rutasConEtapas().map(({ ruta, etapas }) => {
            const r = textosRuta(idioma, ruta);
            return (
              <li key={ruta.id}>
                <Link
                  href={enlace(idioma, `/caminos/${ruta.id}`)}
                  className="block rounded-2xl p-5 h-full transition-transform motion-safe:hover:-translate-y-0.5 active:translate-y-px"
                  style={{ background: C.card, border: `1px solid ${C.line}` }}
                >
                  <h2 style={{ ...fontDisplay, fontSize: 21 }}>{r.nombre}</h2>
                  <Datos
                    datos={[
                      t("Desde {desde}", { desde: ruta.desde }),
                      `${formatKm(ruta.km, idioma)} km`,
                      t("{n} etapas", { n: etapas.length }),
                    ]}
                  />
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
