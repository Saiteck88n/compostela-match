import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarRuta, formatKm, rutasConEtapas, slugEtapa } from "@/lib/caminos";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import { Cta } from "../Cta";

export const dynamicParams = false;

export function generateStaticParams() {
  return rutasConEtapas().map(({ ruta }) => ({ ruta: ruta.id }));
}

export async function generateMetadata({ params }: PageProps<"/caminos/[ruta]">): Promise<Metadata> {
  const r = buscarRuta((await params).ruta);
  if (!r) return {};
  return {
    title: `${r.ruta.nombre}: etapas y compañeros de Camino · Compostela Match`,
    description: `Las ${r.etapas.length} etapas del ${r.ruta.nombre} desde ${r.ruta.desde} (${formatKm(r.ruta.km)} km). Encuentra con quién hacerlo en tus fechas y a tu ritmo.`,
    alternates: { canonical: `/caminos/${r.ruta.id}` },
  };
}

export default async function PaginaRuta({ params }: PageProps<"/caminos/[ruta]">) {
  const r = buscarRuta((await params).ruta);
  if (!r) notFound();
  const { ruta, etapas } = r;
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/caminos" style={{ color: C.sky, fontWeight: 700 }}>
          ← Todos los caminos
        </Link>
        <h1 style={{ ...fontDisplay, fontSize: "clamp(30px, 5vw, 44px)", marginTop: 14, lineHeight: 1.1 }}>{ruta.nombre}</h1>
        <p style={{ color: C.textDim, marginTop: 8 }}>
          Desde {ruta.desde} · {formatKm(ruta.km)} km · {etapas.length} etapas
          {ruta.cuota ? ` · lo eligió el ${formatKm(ruta.cuota)} % de los peregrinos en 2025 (Oficina del Peregrino)` : ""}
        </p>
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 14 }}>{ruta.descripcion}</p>

        <h2 style={{ ...fontDisplay, fontSize: 26, marginTop: 34 }}>Etapas</h2>
        <ol className="mt-4 grid gap-2">
          {etapas.map((e) => (
            <li key={e.orden}>
              <Link
                href={`/caminos/${ruta.id}/${slugEtapa(e)}`}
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
                <span style={{ color: C.textDim, fontSize: 14 }}>{formatKm(e.km)} km</span>
              </Link>
            </li>
          ))}
        </ol>
        <p style={{ color: C.textDim, fontSize: 13, marginTop: 10 }}>
          Etapas de referencia: cada peregrino las adapta a su ritmo y a los albergues.
        </p>

        <Cta
          titulo={`¿Con quién hacer el ${ruta.nombre}?`}
          texto="En Compostela Match ves peregrinos de esta ruta que salen las mismas semanas que tú, a pie o en bici y a tu ritmo, y grupos con plazas. Si los dos queréis caminar juntos, conectáis y podéis hablar."
        />
      </div>
    </main>
  );
}
