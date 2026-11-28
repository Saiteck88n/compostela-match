"use client";

import {
  Bed,
  ChevronDown,
  ExternalLink,
  Hotel,
  MapPin,
  Route,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { useState, type Dispatch, type SetStateAction } from "react";
import { ICONO_POI } from "@/components/ui";
import {
  RITMO_KMDIA,
  RUTAS,
  diasEstimados,
  enlacesLocalidad,
  etapasDeRuta,
  rutaPorId,
} from "@compostela/core";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import type { PerfilUsuario, TipoEnlace } from "@compostela/core";

const ICONO_ENLACE: Record<TipoEnlace, LucideIcon> = {
  albergues: Bed,
  alojamiento: Hotel,
  comer: Utensils,
  mapa: MapPin,
};

const selectStyle = {
  background: C.card,
  ...fontBody,
  fontSize: 14.5,
  fontWeight: 700,
  color: C.text,
  border: `1.5px solid ${C.line}`,
};

/** Dato suelto de la ruta (km, etapas, días…). */
function Dato({ children }: { children: string }) {
  return (
    <span
      className="px-2.5 py-1 rounded-full"
      style={{
        background: C.skySoft,
        ...fontBody,
        fontSize: 11.5,
        fontWeight: 800,
        color: C.skyDark,
      }}
    >
      {children}
    </span>
  );
}

/**
 * Dónde dormir y comer: enlaces a búsquedas de Google Maps y Booking. Allí se
 * ven precios y reseñas reales; aquí no mostramos ninguna valoración.
 */
function DormirYComer({ localidad }: { localidad: string }) {
  return (
    <div className="mt-3 pt-3 space-y-2" style={{ borderTop: `1px dashed ${C.line}` }}>
      {enlacesLocalidad(localidad).map((e) => {
        const Icon = ICONO_ENLACE[e.tipo];
        return (
          <a
            key={e.tipo}
            href={e.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${e.etiqueta} en ${localidad}, abre ${e.destino}`}
            className="flex items-center gap-3 p-2.5 rounded-xl"
            style={{ background: C.cardSoft }}
          >
            <Icon size={16} color={C.sky} />
            <span className="flex-1 min-w-0">
              <span className="block" style={{ ...fontBody, fontSize: 13.5, fontWeight: 800, color: C.text }}>
                {e.etiqueta}
              </span>
              <span className="block" style={{ ...fontBody, fontSize: 11.5, color: C.textDim }}>
                {e.destino}
              </span>
            </span>
            <ExternalLink size={14} color={C.textDim} />
          </a>
        );
      })}
      <p style={{ ...fontBody, fontSize: 11, color: C.textDim }}>
        Se abre en otra pestaña. Precios, disponibilidad y reseñas los da cada web.
      </p>
    </div>
  );
}

export function RutaTab({
  profile,
  setProfile,
}: {
  profile: PerfilUsuario;
  setProfile: Dispatch<SetStateAction<PerfilUsuario>>;
}) {
  const [abierta, setAbierta] = useState<number | null>(null);

  const ruta = rutaPorId(profile.rutaId);
  const etapas = etapasDeRuta(ruta.id);
  const dias = diasEstimados(profile.ritmo, ruta.km);

  // Solo mostramos las etapas desde el punto donde arranca el usuario.
  const desdeOrden = etapas.find((s) => s.id === profile.etapa)?.orden ?? 0;
  const visibles = etapas.filter((s) => s.orden >= desdeOrden);

  return (
    <div>
      <div className="mb-5">
        <p style={{ ...fontBody, fontSize: 12, color: C.sky, fontWeight: 800 }}>
          TU RUTA
        </p>
        <select
          value={ruta.id}
          onChange={(e) => {
            const nueva = e.target.value;
            // Cambiar de ruta invalida la etapa de inicio anterior.
            const primera = etapasDeRuta(nueva)[0];
            setProfile((p) => ({
              ...p,
              rutaId: nueva,
              etapa: primera ? primera.id : 1,
            }));
            setAbierta(null);
          }}
          className="w-full px-4 py-3 rounded-xl outline-none mt-2"
          style={selectStyle}
        >
          {RUTAS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nombre}
            </option>
          ))}
        </select>

        <p style={{ ...fontBody, fontSize: 13, color: C.textDim, marginTop: 8 }}>
          {ruta.descripcion}
        </p>
        <div className="flex gap-2 flex-wrap mt-3">
          <Dato>{`~${ruta.km} km`}</Dato>
          <Dato>{`≈ ${ruta.etapas} etapas`}</Dato>
          <Dato>{`${dias} días a tu ritmo`}</Dato>
          {ruta.cuota !== undefined && (
            <Dato>{`${ruta.cuota}% de los peregrinos`}</Dato>
          )}
        </div>
      </div>

      {etapas.length === 0 ? (
        <div
          className="rounded-3xl p-6 flex flex-col items-center text-center gap-2"
          style={{ background: C.card, border: `1.5px dashed ${C.line}` }}
        >
          <Route color={C.sky} />
          <p style={{ ...fontBody, fontSize: 13.5, fontWeight: 800, color: C.text }}>
            Etapas en preparación
          </p>
          <p style={{ ...fontBody, fontSize: 12.5, color: C.textDim }}>
            Todavía no hemos cargado las etapas del {ruta.nombre}. Preferimos no
            mostrarte kilómetros y pueblos sin verificar. Empieza en{" "}
            <b>{ruta.desde}</b>.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-5">
            <p style={{ ...fontBody, fontSize: 12, color: C.sky, fontWeight: 800 }}>
              DESDE DÓNDE EMPIEZAS
            </p>
            <select
              value={profile.etapa}
              onChange={(e) => {
                setProfile((p) => ({ ...p, etapa: Number(e.target.value) }));
                setAbierta(null);
              }}
              className="w-full px-4 py-3 rounded-xl outline-none mt-2"
              style={selectStyle}
            >
              {etapas.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.from}
                </option>
              ))}
            </select>
          </div>

          <h2 style={{ ...fontDisplay, fontSize: 19, color: C.text, marginBottom: 12 }}>
            {visibles.length === etapas.length
              ? "Etapas destacadas"
              : `Etapas desde ${etapas.find((s) => s.id === profile.etapa)?.from}`}
          </h2>

          <div className="space-y-4">
            {visibles.map((s) => {
          // Marcamos en dorado las etapas que encajan con el ritmo del usuario.
          const fits = s.km <= RITMO_KMDIA[profile.ritmo] + 10;
          const open = abierta === s.id;
          return (
            <div
              key={s.id}
              className="rounded-2xl p-4"
              style={{ background: C.card, border: `1.5px solid ${fits ? C.gold : C.line}` }}
            >
              <div className="flex items-baseline justify-between">
                <h3 style={{ ...fontDisplay, fontSize: 16, color: C.text }}>
                  {s.from} → {s.to}
                </h3>
                <span
                  style={{
                    ...fontBody,
                    fontSize: 13,
                    fontWeight: 800,
                    color: fits ? C.goldDark : C.textDim,
                  }}
                >
                  {s.km} km
                </span>
              </div>
              <p style={{ ...fontBody, fontSize: 12, color: C.textDim, marginTop: 2 }}>
                {s.terrain}
              </p>
              <div className="flex gap-2 flex-wrap mt-3">
                {s.pois.map((poi, idx) => {
                  const Icon = ICONO_POI[poi.i];
                  return (
                    <span
                      key={idx}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full"
                      style={{
                        background: C.cardSoft,
                        fontSize: 11,
                        color: C.textDim,
                        ...fontBody,
                        fontWeight: 700,
                      }}
                    >
                      <Icon size={11} /> {poi.n}
                    </span>
                  );
                })}
              </div>

              <button
                onClick={() => setAbierta(open ? null : s.id)}
                className="flex items-center gap-1.5 mt-3"
                style={{ ...fontBody, fontSize: 12.5, fontWeight: 800, color: C.sky }}
              >
                <Bed size={13} /> Dónde dormir y comer en {s.to}
                <ChevronDown
                  size={14}
                  style={{
                    transform: open ? "rotate(180deg)" : "none",
                    transition: "transform 0.2s",
                  }}
                />
              </button>

                  {open && <DormirYComer localidad={s.to} />}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
