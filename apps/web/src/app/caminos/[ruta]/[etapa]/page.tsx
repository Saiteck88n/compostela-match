import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarEtapa, formatKm, rutasConEtapas, slugEtapa } from "@/lib/caminos";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import { Cta } from "../../Cta";

export const dynamicParams = false;

export function generateStaticParams() {
  return rutasConEtapas().flatMap(({ ruta, etapas }) => etapas.map((e) => ({ ruta: ruta.id, etapa: slugEtapa(e) })));
}

export async function generateMetadata({ params }: PageProps<"/caminos/[ruta]/[etapa]">): Promise<Metadata> {
  const { ruta: rutaId, etapa: s } = await params;
  const r = buscarEtapa(rutaId, s);
  if (!r) return {};
  const { ruta, etapa } = r;
  return {
    title: `Etapa ${etapa.orden}: ${etapa.from} – ${etapa.to} (${ruta.nombre}) · Compostela Match`,
    description: `${etapa.from} – ${etapa.to}: ${formatKm(etapa.km)} km del ${ruta.nombre}. Qué ver y con quién caminar esta etapa.`,
    alternates: { canonical: `/caminos/${ruta.id}/${slugEtapa(etapa)}` },
  };
}

export default async function PaginaEtapa({ params }: PageProps<"/caminos/[ruta]/[etapa]">) {
  const { ruta: rutaId, etapa: s } = await params;
  const r = buscarEtapa(rutaId, s);
  if (!r) notFound();
  const { ruta, etapas, etapa } = r;
  const i = etapas.findIndex((e) => e.orden === etapa.orden);
  const anterior = etapas[i - 1];
  const siguiente = etapas[i + 1];
  const restantes = etapas.slice(i).reduce((a, e) => a + e.km, 0);
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link href={`/caminos/${ruta.id}`} style={{ color: C.sky, fontWeight: 700 }}>
          ← {ruta.nombre}
        </Link>
        <p style={{ color: C.goldDark, fontWeight: 800, letterSpacing: 1.5, fontSize: 13, marginTop: 16 }}>
          ETAPA {etapa.orden} DE {etapas.length}
        </p>
        <h1 style={{ ...fontDisplay, fontSize: "clamp(28px, 5vw, 40px)", marginTop: 6, lineHeight: 1.1 }}>
          {etapa.from} → {etapa.to}
        </h1>
        <p style={{ color: C.textDim, marginTop: 8 }}>
          {formatKm(etapa.km)} km · quedan {formatKm(restantes)} km hasta el final de la ruta
        </p>
        {etapa.terrain ? <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 14 }}>{etapa.terrain}</p> : null}

        {etapa.pois.length > 0 && (
          <>
            <h2 style={{ ...fontDisplay, fontSize: 22, marginTop: 28 }}>Qué ver por el camino</h2>
            <ul className="mt-3 grid gap-1.5 list-disc pl-5">
              {etapa.pois.map((p) => (
                <li key={p.n}>{p.n}</li>
              ))}
            </ul>
          </>
        )}

        <nav className="flex justify-between gap-4 mt-10" aria-label="Etapas">
          {anterior ? (
            <Link href={`/caminos/${ruta.id}/${slugEtapa(anterior)}`} style={{ color: C.sky, fontWeight: 700 }}>
              ← {anterior.from} – {anterior.to}
            </Link>
          ) : (
            <span />
          )}
          {siguiente ? (
            <Link href={`/caminos/${ruta.id}/${slugEtapa(siguiente)}`} style={{ color: C.sky, fontWeight: 700, textAlign: "right" }}>
              {siguiente.from} – {siguiente.to} →
            </Link>
          ) : null}
        </nav>

        <Cta
          titulo={`¿Quién camina de ${etapa.from} a ${etapa.to} en tus fechas?`}
          texto="Marca en la app en qué etapa estás cada día y descubre a otros peregrinos que caminan la misma, sin compartir tu ubicación exacta."
        />
      </div>
    </main>
  );
}
