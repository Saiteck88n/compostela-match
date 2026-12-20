import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cta } from "@/app/caminos/Cta";
import { Cabecera } from "@/components/Cabecera";
import { alternativas, enlace, traductor, type Idioma } from "@/i18n";
import { buscarEtapa, formatKm, slugEtapa, textosRuta } from "@/lib/caminos";
import { C, fontBody, fontDisplay } from "@/lib/tokens";

export function metadatosEtapa(idioma: Idioma, rutaId: string, s: string): Metadata {
  const r = buscarEtapa(rutaId, s);
  if (!r) return {};
  const t = traductor(idioma);
  const { ruta, etapa } = r;
  const { nombre } = textosRuta(idioma, ruta);
  return {
    title: t("Etapa {n}: {desde} – {hasta} ({ruta}) · Yagora", { n: etapa.orden, desde: etapa.from, hasta: etapa.to, ruta: nombre }),
    description: t("{desde} – {hasta}: {km} km del {ruta}. Qué ver y con quién caminar esta etapa.", {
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
  // El terreno y los puntos de interés solo están escritos en español (como en la app).
  const enEspanol = idioma === "es";
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Cabecera
          idioma={idioma}
          ruta={`/caminos/${ruta.id}/${slugEtapa(etapa)}`}
          volver={{ href: enlace(idioma, `/caminos/${ruta.id}`), texto: nombre }}
        />
        <p style={{ color: C.goldDark, fontWeight: 800, letterSpacing: 1.5, fontSize: 13, marginTop: 16 }}>
          {t("ETAPA {n} DE {total}", { n: etapa.orden, total: etapas.length })}
        </p>
        <h1 style={{ ...fontDisplay, fontSize: "clamp(28px, 5vw, 40px)", marginTop: 6, lineHeight: 1.1 }}>
          {etapa.from} → {etapa.to}
        </h1>
        <p style={{ color: C.textDim, marginTop: 8 }}>
          {t("{km} km · quedan {resto} km hasta el final de la ruta", {
            km: formatKm(etapa.km, idioma),
            resto: formatKm(restantes, idioma),
          })}
        </p>
        {enEspanol && etapa.terrain ? <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 14 }}>{etapa.terrain}</p> : null}

        {enEspanol && etapa.pois.length > 0 && (
          <>
            <h2 style={{ ...fontDisplay, fontSize: 22, marginTop: 28 }}>Qué ver por el camino</h2>
            <ul className="mt-3 grid gap-1.5 list-disc pl-5">
              {etapa.pois.map((p) => (
                <li key={p.n}>{p.n}</li>
              ))}
            </ul>
          </>
        )}

        <nav className="flex justify-between gap-4 mt-10" aria-label={t("Etapas")}>
          {anterior ? (
            <Link href={a(anterior)} style={{ color: C.sky, fontWeight: 700 }}>
              ← {anterior.from} – {anterior.to}
            </Link>
          ) : (
            <span />
          )}
          {siguiente ? (
            <Link href={a(siguiente)} style={{ color: C.sky, fontWeight: 700, textAlign: "right" }}>
              {siguiente.from} – {siguiente.to} →
            </Link>
          ) : null}
        </nav>

        <Cta
          idioma={idioma}
          titulo={t("¿Quién camina de {desde} a {hasta} en tus fechas?", { desde: etapa.from, hasta: etapa.to })}
          texto={t(
            "Marca en la app en qué etapa estás cada día y descubre a otros peregrinos que caminan la misma, sin compartir tu ubicación exacta.",
          )}
        />
      </div>
    </main>
  );
}
