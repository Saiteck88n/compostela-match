import type { Metadata } from "next";
import Link from "next/link";
import { Cta } from "@/app/caminos/Cta";
import { Cabecera } from "@/components/Cabecera";
import { Migas } from "@/components/Migas";
import { alternativas, enlace, traductor, type Idioma } from "@/i18n";
import { formatKm, slugEtapa, textosRuta } from "@/lib/caminos";
import { comparativa, ultimosCien } from "@/lib/planificar";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export const RUTA_PLANIFICAR = "/planificar";

export function metadatosPlanificar(idioma: Idioma): Metadata {
  const t = traductor(idioma);
  return {
    title: t("Planificar el Camino de Santiago: rutas, etapas y días · Yagora"),
    description: t(
      "Compara las rutas del Camino de Santiago: kilómetros, etapas, días y subida. Planifica la tuya y encuentra con quién caminar.",
    ),
    alternates: alternativas(idioma, RUTA_PLANIFICAR),
  };
}

export function Planificar({ idioma }: { idioma: Idioma }) {
  const t = traductor(idioma);
  const a = (ruta: string) => enlace(idioma, ruta);
  const h2 = { ...fontDisplay, fontSize: 26, marginTop: 44 };
  const celda = { padding: "10px 12px", borderTop: `1px solid ${C.line}` };
  const pasos = [
    { titulo: t("Elige la ruta"), texto: t("Mira los días que tienes, los kilómetros y cuánto se sube.") },
    { titulo: t("Elige las fechas"), texto: t("En verano hay más gente y más calor; en invierno cierran muchos albergues.") },
    { titulo: t("Revisa cada etapa"), texto: t("Aquí tienes los kilómetros y el perfil de cada una. Alárgalas o acórtalas a tu ritmo.") },
    { titulo: t("Busca con quién ir"), texto: t("En Yagora ves peregrinos y grupos de tu ruta que salen en tus fechas.") },
  ];
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <Migas idioma={idioma} pasos={[{ nombre: t("Planificar"), ruta: RUTA_PLANIFICAR }]} />
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Cabecera idioma={idioma} ruta={RUTA_PLANIFICAR} />
        <h1 style={{ ...fontDisplay, fontSize: "clamp(30px, 5vw, 44px)", marginTop: 28, lineHeight: 1.1 }}>
          {t("Planifica tu Camino de Santiago")}
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 12, color: C.textDim }}>
          {t("Compara las rutas, calcula cuántos días necesitas y mira cuánto se sube antes de elegir.")}
        </p>

        <h2 style={h2}>{t("Qué ruta elegir y cuántos días hacen falta")}</h2>
        {/* En el móvil la tabla se desliza de lado; el foco permite hacerlo con el teclado. */}
        <div
          className="mt-4 overflow-x-auto rounded-2xl"
          style={{ background: C.card, border: `1px solid ${C.line}` }}
          tabIndex={0}
          role="region"
          aria-label={t("Comparativa de rutas")}
        >
          <table className="w-full text-left" style={{ fontSize: 15, minWidth: 620, borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ color: C.textDim, fontSize: 13 }}>
                {[t("Ruta"), "km", t("Etapas"), t("Días a 20 km"), t("Días a 25 km"), t("Subida total")].map((x) => (
                  <th key={x} scope="col" style={{ padding: "10px 12px" }}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparativa().map((f) => (
                <tr key={f.ruta.id}>
                  <th scope="row" style={celda}>
                    <Link href={a(`/caminos/${f.ruta.id}`)} style={{ color: C.sky }}>
                      {textosRuta(idioma, f.ruta).nombre}
                    </Link>
                  </th>
                  <td style={celda}>{formatKm(f.ruta.km, idioma)}</td>
                  <td style={celda}>{f.etapas}</td>
                  <td style={celda}>{f.a20}</td>
                  <td style={celda}>{f.a25}</td>
                  <td style={celda}>{f.sube === null ? t("Sin medir") : `${formatKm(f.sube, idioma)} m`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ color: C.textDim, fontSize: 13, marginTop: 10 }}>
          {t("Los días son orientativos: no cuentan descansos. La subida es aproximada, calculada con datos de OpenStreetMap.")}
        </p>

        <h2 style={h2}>{t("Si tienes pocos días: los últimos 100 km")}</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {ultimosCien().map(({ ruta, etapas, km }) => (
            <li key={ruta.id}>
              <Link
                href={a(`/caminos/${ruta.id}/${slugEtapa(etapas[0])}`)}
                className="block rounded-2xl p-4 h-full active:translate-y-px"
                style={{ background: C.card, border: `1px solid ${C.line}` }}
              >
                <span className="block" style={{ fontWeight: 700 }}>
                  {t("Desde {desde}", { desde: etapas[0].from })}
                </span>
                <span style={{ color: C.textDim, fontSize: 14 }}>
                  {textosRuta(idioma, ruta).nombre} · {t("{n} etapas", { n: etapas.length })} · {formatKm(km, idioma)} km
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <h2 style={h2}>{t("Paso a paso")}</h2>
        <ol className="mt-4 grid gap-4">
          {pasos.map((p, i) => (
            <li key={p.titulo} className="flex gap-4">
              <span
                aria-hidden
                className="grid place-items-center rounded-full shrink-0"
                style={{ width: 34, height: 34, background: C.goldSoft, color: C.goldDark, fontWeight: 800 }}
              >
                {i + 1}
              </span>
              <span>
                <span className="block" style={{ fontWeight: 700 }}>
                  {p.titulo}
                </span>
                <span style={{ lineHeight: 1.55 }}>{p.texto}</span>
              </span>
            </li>
          ))}
        </ol>

        <Cta
          idioma={idioma}
          titulo={t("No hagas el Camino solo (si no quieres)")}
          texto={t("Dinos tu ruta y tu fecha de salida: te enseñamos peregrinos y grupos que coinciden contigo.")}
        />
      </div>
    </main>
  );
}
