import type { Metadata } from "next";
import Link from "next/link";
import { formatKm, rutasConEtapas } from "@/lib/caminos";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import { Cta } from "./Cta";

export const metadata: Metadata = {
  title: "Caminos de Santiago: rutas, etapas y con quién hacerlos · Compostela Match",
  description:
    "Todas las rutas del Camino de Santiago con sus etapas y kilómetros. Encuentra peregrinos que salen en tus fechas y caminan a tu ritmo.",
  alternates: { canonical: "/caminos" },
};

export default function Caminos() {
  return (
    <main style={{ ...fontBody, background: C.bg, color: C.text }} className="flex-1">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/" style={{ color: C.sky, fontWeight: 700 }}>
          ← Compostela Match
        </Link>
        <h1 style={{ ...fontDisplay, fontSize: "clamp(30px, 5vw, 44px)", marginTop: 14, lineHeight: 1.1 }}>
          Los Caminos de Santiago y sus etapas
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, marginTop: 12, color: C.textDim }}>
          Elige tu ruta para ver sus etapas, los kilómetros de cada una y cómo encontrar con quién caminarla.
        </p>
        <ul className="grid gap-4 md:grid-cols-2 mt-8">
          {rutasConEtapas().map(({ ruta, etapas }) => (
            <li key={ruta.id}>
              <Link
                href={`/caminos/${ruta.id}`}
                className="block rounded-2xl p-5 h-full transition-transform hover:-translate-y-0.5"
                style={{ background: C.card, border: `1px solid ${C.line}` }}
              >
                <h2 style={{ ...fontDisplay, fontSize: 21 }}>{ruta.nombre}</h2>
                <p style={{ color: C.textDim, fontSize: 14, marginTop: 4 }}>
                  Desde {ruta.desde} · {formatKm(ruta.km)} km · {etapas.length} etapas
                </p>
                <p style={{ marginTop: 8, lineHeight: 1.5 }}>{ruta.descripcion}</p>
              </Link>
            </li>
          ))}
        </ul>
        <Cta
          titulo="No hagas el Camino solo (si no quieres)"
          texto="Dinos tu ruta y tu fecha de salida: te enseñamos peregrinos y grupos que coinciden contigo."
        />
      </div>
    </main>
  );
}
