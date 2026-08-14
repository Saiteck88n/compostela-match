"use client";

import { Bed, ChevronDown, Star, Utensils, Wine, type LucideIcon } from "lucide-react";
import { useState } from "react";
import {
  RECOMENDACIONES,
  RITMO_KMDIA,
  STAGES,
  TOTAL_KM,
  diasEstimados,
} from "@/lib/data";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import type { Profile, Reco, RecoCategoria } from "@/lib/types";

const CATS: { k: RecoCategoria; l: string; i: LucideIcon }[] = [
  { k: "alojamiento", l: "Dormir", i: Bed },
  { k: "restaurantes", l: "Comer", i: Utensils },
  { k: "ocio", l: "Ocio", i: Wine },
];

function RecoItem({
  nombre,
  tipo,
  precio,
  rating,
  icon: Icon,
}: Reco & { icon: LucideIcon }) {
  return (
    <div
      className="flex items-center gap-3 py-2.5"
      style={{ borderBottom: `1px solid ${C.line}` }}
    >
      <span
        className="flex items-center justify-center rounded-xl shrink-0"
        style={{ width: 36, height: 36, background: C.cardSoft }}
      >
        <Icon size={16} color={C.textDim} />
      </span>
      <div className="flex-1 min-w-0">
        <p style={{ ...fontBody, fontSize: 13.5, fontWeight: 800, color: C.text }}>
          {nombre}
        </p>
        <p style={{ ...fontBody, fontSize: 11.5, color: C.textDim }}>{tipo}</p>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <span style={{ ...fontBody, fontSize: 11, fontWeight: 800, color: C.goldDark }}>
          {precio}
        </span>
        <span className="flex items-center gap-1">
          <Star size={11} color={C.gold} fill={C.gold} />
          <span style={{ ...fontBody, fontSize: 11, color: C.textDim, fontWeight: 700 }}>
            {rating}
          </span>
        </span>
      </div>
    </div>
  );
}

function StageRecomendaciones({ stageId }: { stageId: number }) {
  const [cat, setCat] = useState<RecoCategoria>("alojamiento");
  const data = RECOMENDACIONES[stageId];
  if (!data) return null;

  const iconoDe: Record<RecoCategoria, LucideIcon> = {
    alojamiento: Bed,
    restaurantes: Utensils,
    ocio: Wine,
  };

  return (
    <div className="mt-3 pt-3" style={{ borderTop: `1px dashed ${C.line}` }}>
      <div className="flex gap-2 mb-2">
        {CATS.map((c) => {
          const Icon = c.i;
          const active = cat === c.k;
          return (
            <button
              key={c.k}
              onClick={() => setCat(c.k)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl"
              style={{
                background: active ? C.gold : C.cardSoft,
                ...fontBody,
                fontSize: 12,
                fontWeight: 800,
                color: active ? "#fff" : C.textDim,
              }}
            >
              <Icon size={13} /> {c.l}
            </button>
          );
        })}
      </div>
      <div>
        {data[cat].map((item, idx) => (
          <RecoItem key={idx} {...item} icon={iconoDe[cat]} />
        ))}
      </div>
      {/*
        AVISO IMPORTANTE: los precios y valoraciones de data.ts son inventados y
        están atribuidos a negocios reales. Este aviso debe seguir visible hasta
        que las valoraciones vengan de Google Places en vivo (fase 3).
      */}
      <p
        style={{
          ...fontBody,
          fontSize: 11,
          color: C.textDim,
          marginTop: 10,
          fontStyle: "italic",
        }}
      >
        Datos de ejemplo. Las valoraciones y precios todavía no son reales.
      </p>
    </div>
  );
}

export function RutaTab({ profile }: { profile: Profile }) {
  const dias = diasEstimados(profile.ritmo);
  const [abierta, setAbierta] = useState<number | null>(null);

  return (
    <div>
      <div className="flex items-baseline justify-between mb-5">
        <div>
          <p style={{ ...fontBody, fontSize: 12, color: C.sky, fontWeight: 800 }}>
            CAMINO FRANCÉS
          </p>
          <h2 style={{ ...fontDisplay, fontSize: 21, color: C.text }}>
            Etapas destacadas
          </h2>
        </div>
        <p
          style={{
            ...fontBody,
            fontSize: 12,
            color: C.textDim,
            textAlign: "right",
            fontWeight: 700,
          }}
        >
          {TOTAL_KM} km · {dias} días
        </p>
      </div>

      <div className="space-y-4">
        {STAGES.map((s) => {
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
                  const Icon = poi.i;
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

              {open && <StageRecomendaciones stageId={s.id} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
