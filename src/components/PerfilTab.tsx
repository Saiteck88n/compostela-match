"use client";

import {
  Bike,
  Camera,
  ChevronRight,
  Church,
  Coffee,
  Footprints,
  MapPin,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { Chip } from "@/components/ui";
import { RITMO_KMDIA, RITMO_LABEL, RITMOS, diasEstimados, formatFecha } from "@/lib/data";
import {
  BUSCAS,
  GENERO_LABEL,
  IDIOMA_LABEL,
  MOTIVO_LABEL,
  borrarPerfil,
} from "@/lib/perfil";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import type { Parada, PerfilUsuario } from "@/lib/types";

const PARADAS: { k: Parada; l: string; i: LucideIcon }[] = [
  { k: "comer", l: "Comer", i: Utensils },
  { k: "beber", l: "Café / bar", i: Coffee },
  { k: "fotos", l: "Miradores", i: Camera },
  { k: "historia", l: "Historia", i: Church },
];

function SectionLabel({ children }: { children: string }) {
  return (
    <p
      style={{
        ...fontBody,
        fontSize: 12,
        color: C.sky,
        fontWeight: 800,
        letterSpacing: 0.5,
      }}
    >
      {children}
    </p>
  );
}

/** Etiqueta informativa, no pulsable. */
function Etiqueta({ children }: { children: string }) {
  return (
    <span
      className="px-2.5 py-1 rounded-full"
      style={{
        background: C.cardSoft,
        ...fontBody,
        fontSize: 11.5,
        fontWeight: 700,
        color: C.textDim,
      }}
    >
      {children}
    </span>
  );
}

export function PerfilTab({
  profile,
  setProfile,
  goRuta,
}: {
  profile: PerfilUsuario;
  setProfile: Dispatch<SetStateAction<PerfilUsuario>>;
  goRuta: () => void;
}) {
  const dias = diasEstimados(profile.ritmo);

  return (
    <div className="space-y-7">
      {/* Cabecera con lo que rellenaste en la bienvenida. */}
      <div
        className="rounded-3xl p-4"
        style={{ background: C.card, border: `1.5px solid ${C.line}` }}
      >
        <div className="flex items-center gap-4">
          <span
            className="rounded-full shrink-0 overflow-hidden"
            style={{ width: 68, height: 68, border: `2px solid ${C.gold}` }}
          >
            {/* Data URL guardada en el navegador: next/image no aplica. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={profile.foto}
              alt={`Foto de ${profile.usuario}`}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </span>
          <div className="min-w-0">
            <h2 style={{ ...fontDisplay, fontSize: 20, color: C.text }}>
              {profile.usuario}, {profile.edad}
            </h2>
            <p style={{ ...fontBody, fontSize: 12.5, color: C.textDim, marginTop: 1 }}>
              {GENERO_LABEL[profile.genero]}
              {profile.origen && ` · ${profile.origen}`}
            </p>
            {profile.fechaInicio && (
              <p
                className="flex items-center gap-1"
                style={{ ...fontBody, fontSize: 12.5, color: C.textDim, marginTop: 2 }}
              >
                <MapPin size={12} /> Sale el {formatFecha(profile.fechaInicio)}
              </p>
            )}
          </div>
        </div>

        <p style={{ ...fontBody, fontSize: 13.5, color: C.text, marginTop: 12, lineHeight: 1.5 }}>
          {profile.descripcion}
        </p>

        <div className="flex gap-2 flex-wrap mt-3">
          <Etiqueta>{MOTIVO_LABEL[profile.motivo]}</Etiqueta>
          {profile.idiomas.map((i) => (
            <Etiqueta key={i}>{IDIOMA_LABEL[i]}</Etiqueta>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>¿QUÉ BUSCAS?</SectionLabel>
        <div className="flex gap-3 mt-3 flex-wrap">
          {BUSCAS.map((b) => (
            <Chip
              key={b.k}
              active={profile.busca === b.k}
              onClick={() => setProfile((p) => ({ ...p, busca: b.k }))}
            >
              {b.l}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>TU MODO</SectionLabel>
        <div className="flex gap-3 mt-3">
          <Chip
            icon={Footprints}
            active={profile.modo === "pie"}
            onClick={() => setProfile((p) => ({ ...p, modo: "pie" }))}
          >
            A pie
          </Chip>
          <Chip
            icon={Bike}
            active={profile.modo === "bici"}
            onClick={() => setProfile((p) => ({ ...p, modo: "bici" }))}
          >
            Bicicleta
          </Chip>
        </div>
      </div>

      <div>
        <SectionLabel>TU RITMO</SectionLabel>
        <div className="flex gap-3 mt-3 flex-wrap">
          {RITMOS.map((r) => (
            <Chip
              key={r}
              active={profile.ritmo === r}
              onClick={() => setProfile((p) => ({ ...p, ritmo: r }))}
            >
              {RITMO_LABEL[r]}
            </Chip>
          ))}
        </div>
        <p style={{ ...fontBody, fontSize: 13, color: C.textDim, marginTop: 10 }}>
          ~{RITMO_KMDIA[profile.ritmo]} km/día · terminarías el Camino Francés en{" "}
          <span style={{ color: C.goldDark, fontWeight: 800 }}>{dias} días</span>
        </p>
      </div>

      <div>
        <SectionLabel>TUS PARADAS FAVORITAS</SectionLabel>
        <div className="flex gap-3 mt-3 flex-wrap">
          {PARADAS.map((o) => (
            <Chip
              key={o.k}
              icon={o.i}
              active={profile.paradas.includes(o.k)}
              onClick={() =>
                setProfile((p) => ({
                  ...p,
                  paradas: p.paradas.includes(o.k)
                    ? p.paradas.filter((x) => x !== o.k)
                    : [...p.paradas, o.k],
                }))
              }
            >
              {o.l}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>DÍAS DISPONIBLES</SectionLabel>
        <div className="flex items-center gap-4 mt-3">
          <input
            type="range"
            min="5"
            max="45"
            value={profile.dias}
            onChange={(e) =>
              setProfile((p) => ({ ...p, dias: Number(e.target.value) }))
            }
            style={{ accentColor: C.gold, flex: 1 }}
          />
          <span
            style={{
              ...fontBody,
              fontWeight: 800,
              color: C.text,
              fontSize: 15,
              width: 66,
              textAlign: "right",
            }}
          >
            {profile.dias} días
          </span>
        </div>
      </div>

      <button
        onClick={goRuta}
        className="w-full py-3.5 rounded-2xl flex items-center justify-center gap-2"
        style={{ background: C.text, color: C.card, ...fontBody, fontWeight: 800 }}
      >
        Ver mi ruta <ChevronRight size={16} />
      </button>

      <button
        onClick={borrarPerfil}
        className="w-full py-2"
        style={{ ...fontBody, fontSize: 12.5, color: C.textDim, fontWeight: 700 }}
      >
        Rehacer mi perfil desde cero
      </button>
    </div>
  );
}
