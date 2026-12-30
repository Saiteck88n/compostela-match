import { escalaAlturas, perfilAlturas, tr, type PuntoAltura, type Stage } from "@compostela/core";
import { enIdioma, type Idioma } from "@/i18n";
import { formatKm } from "@/lib/caminos";
import { C, fontDisplay } from "@/lib/tokens";

const ANCHO = 800;
const ALTO = 160;
const MARGEN = 8;

/** Perfil de alturas de una etapa o de una ruta entera (los mismos datos que la app). */
export function Perfil({ idioma, etapas }: { idioma: Idioma; etapas: Stage[] }) {
  const p = perfilAlturas(etapas);
  if (!p) return null;
  const { desde, hasta } = escalaAlturas(p);
  const x = (q: PuntoAltura) => ((q.km / p.km) * ANCHO).toFixed(1);
  const y = (q: PuntoAltura) => (ALTO - MARGEN - ((q.alt - desde) / (hasta - desde)) * (ALTO - MARGEN * 2)).toFixed(1);
  const linea = (trozo: PuntoAltura[]) => trozo.map((q, i) => `${i ? "L" : "M"}${x(q)} ${y(q)}`).join("");
  const metros = (n: number) => `${formatKm(Math.round(n), idioma)} m`;
  // Los mismos textos que la app: salen del diccionario del núcleo.
  const textos = enIdioma(idioma, () => ({
    titulo: tr("Perfil de alturas"),
    resumen:
      p.sube === null || p.baja === null
        ? tr("Punto más alto: {max}. Falta medir alguna etapa.", { max: metros(p.max) })
        : tr("Subes {sube}, bajas {baja}. Punto más alto: {max}.", { sube: metros(p.sube), baja: metros(p.baja), max: metros(p.max) }),
    fuente: tr("Aproximado. © OpenStreetMap (ODbL). Alturas: Mapzen, USGS y Copernicus, financiado por la UE"),
  }));
  return (
    <section className="mt-10">
      <h2 style={{ ...fontDisplay, fontSize: 24 }}>{textos.titulo}</h2>
      <p style={{ marginTop: 8, fontWeight: 700 }}>{textos.resumen}</p>
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${textos.titulo}. ${textos.resumen}`}
        className="mt-3 w-full"
        style={{ height: 130 }}
      >
        {p.trozos.map((trozo) => (
          <g key={trozo[0].km}>
            <path d={`${linea(trozo)}L${x(trozo[trozo.length - 1])} ${ALTO}L${x(trozo[0])} ${ALTO}Z`} fill={C.skySoft} />
            <path d={linea(trozo)} fill="none" stroke={C.sky} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </g>
        ))}
      </svg>
      <div className="flex justify-between" style={{ color: C.textDim, fontSize: 13, borderTop: `1px solid ${C.line}`, paddingTop: 4 }}>
        <span>0 km</span>
        <span>{formatKm(p.km, idioma)} km</span>
      </div>
      <p style={{ fontSize: 12, marginTop: 4 }}>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" style={{ color: C.textDim, textDecoration: "underline" }}>
          {textos.fuente}
        </a>
      </p>
    </section>
  );
}
