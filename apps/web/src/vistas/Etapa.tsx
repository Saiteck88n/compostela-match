import { enlaceLugar, enlacesLocalidad, lugaresDeEtapa, type Stage } from "@compostela/core";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cta } from "@/app/caminos/Cta";
import { Cabecera } from "@/components/Cabecera";
import { alternativas, enIdioma, enlace, traductor, type Idioma } from "@/i18n";
import { buscarEtapa, formatKm, slugEtapa, textosRuta } from "@/lib/caminos";
import { Migas } from "@/components/Migas";
import { Perfil } from "@/components/Perfil";
import { Datos } from "@/components/Datos";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export function metadatosEtapa(idioma: Idioma, rutaId: string, s: string): Metadata {
  const r = buscarEtapa(rutaId, s);
  if (!r) return {};
  const t = traductor(idioma);
  const { ruta, etapa } = r;
  const { nombre } = textosRuta(idioma, ruta);
  return {
    title: t("Etapa {desde} – {hasta} ({ruta})", { desde: etapa.from, hasta: etapa.to, ruta: nombre }),
    description: t("{desde} – {hasta}: {km} km del {ruta}. Perfil de alturas, qué ver y con quién caminar esta etapa.", {
      desde: etapa.from,
      hasta: etapa.to,
      km: formatKm(etapa.km, idioma),
      ruta: nombre,
    }),
    alternates: alternativas(idioma, `/caminos/${ruta.id}/${slugEtapa(etapa)}`),
  };
}

export function PaginaEtapa({ idioma, rutaId, s }: { idioma: Idioma; rutaId: string; s: string }) {
  const r = buscarEtapa(rutaId, s);
  if (!r) notFound();
  const t = traductor(idioma);
  const { ruta, etapas, etapa } = r;
  const { nombre } = textosRuta(idioma, ruta);
  const i = etapas.findIndex((e) => e.orden === etapa.orden);
  const anterior = etapas[i - 1];
  const siguiente = etapas[i + 1];
  const restantes = etapas.slice(i).reduce((a, e) => a + e.km, 0);
  const a = (e: typeof etapa) => enlace(idioma, `/caminos/${ruta.id}/${slugEtapa(e)}`);
  // El terreno, los puntos de interés y las descripciones de la guía solo están
  // escritos en español (como en la app); los nombres de los lugares valen en todos.
  const enEspanol = idioma === "es";
  const lugares = lugaresDeEtapa(ruta.id, etapa);
  const servicios = enIdioma(idioma, () => enlacesLocalidad(etapa.to));
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <Migas
        idioma={idioma}
        pasos={[
          { nombre: t("Caminos y etapas"), ruta: "/caminos" },
          { nombre, ruta: `/caminos/${ruta.id}` },
          { nombre: `${etapa.from} – ${etapa.to}`, ruta: `/caminos/${ruta.id}/${slugEtapa(etapa)}` },
        ]}
      />
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Cabecera
          idioma={idioma}
          ruta={`/caminos/${ruta.id}/${slugEtapa(etapa)}`}
          volver={{ href: enlace(idioma, `/caminos/${ruta.id}`), texto: nombre }}
        />
        <h1 style={{ ...fontDisplay, fontSize: "clamp(28px, 5vw, 40px)", marginTop: 10, lineHeight: 1.1 }}>
          {t("Etapa {n}: {desde} → {hasta}", { n: etapa.orden, desde: etapa.from, hasta: etapa.to })}
        </h1>
        <Datos
          datos={[
            t("Etapa {n} de {total}", { n: etapa.orden, total: etapas.length }),
            `${formatKm(etapa.km, idioma)} km`,
            t("Quedan {resto} km hasta el final", { resto: formatKm(restantes, idioma) }),
          ]}
        />
        {enEspanol && etapa.terrain ? <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 14 }}>{etapa.terrain}</p> : null}

        <Perfil idioma={idioma} etapas={[etapa]} />

        {lugares.length > 0 || (enEspanol && etapa.pois.length > 0) ? (
          <section className="mt-10">
            <h2 style={{ ...fontDisplay, fontSize: 24 }}>{t("Qué ver en esta etapa")}</h2>
            <ul className="mt-4 grid gap-3">
              {lugares.map((l) => (
                <li key={l.id} className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
                  <a href={enlaceLugar(l)} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700 }}>
                    {l.nombre}
                  </a>
                  <span style={{ color: C.textDim, fontSize: 14 }}> ({l.localidad})</span>
                  {enEspanol ? <p style={{ lineHeight: 1.55, marginTop: 4 }}>{l.descripcion}</p> : null}
                </li>
              ))}
              {enEspanol
                ? etapa.pois
                    .filter((p) => !lugares.some((l) => l.nombre === p.n))
                    .map((p) => (
                      <li key={p.n} className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
                        <span style={{ fontWeight: 700 }}>{p.n}</span>
                      </li>
                    ))
                : null}
            </ul>
          </section>
        ) : null}

        <section className="mt-10">
          <h2 style={{ ...fontDisplay, fontSize: 24 }}>{t("Dónde dormir y comer en {lugar}", { lugar: etapa.to })}</h2>
          <p style={{ color: C.textDim, fontSize: 14, marginTop: 6 }}>
            {t("Abren búsquedas en Google Maps y Booking: allí ves las opiniones y los precios reales.")}
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {servicios.map((e) => (
              <li key={e.tipo}>
                <a
                  href={e.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block rounded-full px-4 py-2 active:translate-y-px"
                  style={{ background: C.card, border: `1px solid ${C.line}`, fontWeight: 700, fontSize: 14 }}
                >
                  {e.etiqueta}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <Cta
          idioma={idioma}
          titulo={t("¿Quién camina de {desde} a {hasta} en tus fechas?", { desde: etapa.from, hasta: etapa.to })}
          texto={t(
            "Marca en la app en qué etapa estás cada día y descubre a otros peregrinos que caminan la misma, sin compartir tu ubicación exacta.",
          )}
        />

        <nav className="grid gap-3 sm:grid-cols-2 mt-10" aria-label={t("Etapas")}>
          {anterior ? <Vecina href={a(anterior)} rotulo={t("Etapa anterior")} etapa={anterior} /> : <span />}
          {siguiente ? <Vecina href={a(siguiente)} rotulo={t("Etapa siguiente")} etapa={siguiente} derecha /> : null}
        </nav>
      </div>
    </main>
  );
}

/** Enlace a la etapa anterior o siguiente, con su recorrido. */
function Vecina({ href, rotulo, etapa, derecha }: { href: string; rotulo: string; etapa: Stage; derecha?: boolean }) {
  const Icono = derecha ? ChevronRight : ChevronLeft;
  return (
    <Link
      href={href}
      className={`flex items-center gap-2 rounded-2xl p-4 active:translate-y-px ${derecha ? "sm:justify-end sm:text-right" : ""}`}
      style={{ background: C.card, border: `1px solid ${C.line}` }}
    >
      {derecha ? null : <Icono size={20} aria-hidden style={{ color: C.sky, flexShrink: 0 }} />}
      <span>
        <span className="block" style={{ color: C.textDim, fontSize: 13 }}>
          {rotulo}
        </span>
        <span className="block" style={{ fontWeight: 700 }}>
          {etapa.from} → {etapa.to}
        </span>
      </span>
      {derecha ? <Icono size={20} aria-hidden style={{ color: C.sky, flexShrink: 0 }} /> : null}
    </Link>
  );
}
