import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cta, CtaCorta } from "@/app/caminos/Cta";
import { Cabecera } from "@/components/Cabecera";
import { Migas } from "@/components/Migas";
import { Perfil } from "@/components/Perfil";
import { Preguntas } from "@/components/Preguntas";
import { Datos } from "@/components/Datos";
import { alternativas, enlace, traductor, type Idioma } from "@/i18n";
import { buscarRuta, formatKm, slugEtapa, textosRuta } from "@/lib/caminos";
import { preguntasRuta, resumenRuta } from "@/lib/fichas";
import { MESES, nombreMes } from "@/lib/meses";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import { rutaMes } from "@/vistas/RutaMes";

export function metadatosRuta(idioma: Idioma, rutaId: string): Metadata {
  const r = buscarRuta(rutaId);
  if (!r) return {};
  const t = traductor(idioma);
  const { nombre } = textosRuta(idioma, r.ruta);
  return {
    title: t("{ruta}: etapas, kilómetros y perfil · Yagora", { ruta: nombre }),
    description: t(
      "Las {n} etapas del {ruta} desde {desde} ({km} km). Encuentra con quién hacerlo en tus fechas y a tu ritmo.",
      { n: r.etapas.length, ruta: nombre, desde: r.ruta.desde, km: formatKm(r.ruta.km, idioma) },
    ),
    alternates: alternativas(idioma, `/caminos/${r.ruta.id}`),
  };
}

export function PaginaRuta({ idioma, rutaId }: { idioma: Idioma; rutaId: string }) {
  const r = buscarRuta(rutaId);
  if (!r) notFound();
  const t = traductor(idioma);
  const { ruta, etapas } = r;
  const { nombre, descripcion } = textosRuta(idioma, ruta);
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <Migas
        idioma={idioma}
        pasos={[
          { nombre: t("Caminos y etapas"), ruta: "/caminos" },
          { nombre, ruta: `/caminos/${ruta.id}` },
        ]}
      />
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Cabecera
          idioma={idioma}
          ruta={`/caminos/${ruta.id}`}
          volver={{ href: enlace(idioma, "/caminos"), texto: t("Todos los caminos") }}
        />
        <h1 style={{ ...fontDisplay, fontSize: "clamp(30px, 5vw, 44px)", marginTop: 10, lineHeight: 1.1 }}>{nombre}</h1>
        <Datos
          datos={[
            t("Desde {desde}", { desde: ruta.desde }),
            `${formatKm(ruta.km, idioma)} km`,
            t("{n} etapas", { n: etapas.length }),
          ]}
        />
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 14 }}>{descripcion}</p>
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 8 }}>{resumenRuta(t, idioma, ruta, etapas).join(" ")}</p>
        {ruta.cuota ? (
          <p style={{ color: C.textDim, fontSize: 14, marginTop: 6 }}>
            {t("Lo eligió el {cuota} % de los peregrinos en 2025 (Oficina del Peregrino).", {
              cuota: formatKm(ruta.cuota, idioma),
            })}
          </p>
        ) : null}
        <CtaCorta idioma={idioma} texto={t("¿Buscas con quién hacer el {ruta}? Mira quién sale en tus fechas.", { ruta: nombre })} />

        <Perfil idioma={idioma} etapas={etapas} />

        <h2 style={{ ...fontDisplay, fontSize: 26, marginTop: 34 }}>{t("Etapas")}</h2>
        <ol className="mt-4 grid gap-2">
          {etapas.map((e) => (
            <li key={e.orden}>
              <Link
                href={enlace(idioma, `/caminos/${ruta.id}/${slugEtapa(e)}`)}
                className="flex items-center gap-4 rounded-xl px-4 py-3"
                style={{ background: C.card, border: `1px solid ${C.line}` }}
              >
                <span
                  className="grid place-items-center rounded-full shrink-0"
                  style={{ width: 34, height: 34, background: C.goldSoft, color: C.goldDark, fontWeight: 800 }}
                >
                  {e.orden}
                </span>
                <span className="flex-1" style={{ fontWeight: 700 }}>
                  {e.from} → {e.to}
                </span>
                <span style={{ color: C.textDim, fontSize: 14 }}>{formatKm(e.km, idioma)} km</span>
              </Link>
            </li>
          ))}
        </ol>
        <p style={{ color: C.textDim, fontSize: 13, marginTop: 10 }}>
          {t("Etapas de referencia: cada peregrino las adapta a su ritmo y a los albergues.")}
        </p>

        <h2 style={{ ...fontDisplay, fontSize: 22, marginTop: 34 }}>{t("¿Cuándo sales?")}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {MESES.map((m) => (
            <li key={m}>
              <Link
                href={enlace(idioma, rutaMes(ruta.id, m))}
                className="inline-block rounded-full px-4 py-2"
                style={{ background: C.card, border: `1px solid ${C.line}`, fontWeight: 700, fontSize: 14 }}
              >
                {nombreMes(idioma, m)}
              </Link>
            </li>
          ))}
        </ul>

        <Preguntas idioma={idioma} preguntas={preguntasRuta(t, idioma, nombre, ruta, etapas)} />

        <Cta
          idioma={idioma}
          titulo={t("¿Con quién hacer el {ruta}?", { ruta: nombre })}
          texto={t(
            "En Yagora ves peregrinos de esta ruta que salen las mismas semanas que tú, a pie o en bici y a tu ritmo, y grupos con plazas. Si los dos queréis caminar juntos, conectáis y podéis hablar.",
          )}
        />
      </div>
    </main>
  );
}
