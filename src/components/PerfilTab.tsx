"use client";

import {
  Bike,
  Camera,
  ChevronRight,
  Church,
  Coffee,
  Footprints,
  UserRound,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { Chip } from "@/components/ui";
import { RITMO_KMDIA, RITMO_LABEL, RITMOS, diasEstimados } from "@/lib/data";
import { C, fontBody } from "@/lib/tokens";
import type { Parada, Profile } from "@/lib/types";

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

export function PerfilTab({
  profile,
  setProfile,
  goRuta,
}: {
  profile: Profile;
  setProfile: Dispatch<SetStateAction<Profile>>;
  goRuta: () => void;
}) {
  const dias = diasEstimados(profile.ritmo);

  return (
    <div className="space-y-7">
      <div>
        <SectionLabel>¿CÓMO QUIERES IR?</SectionLabel>
        <div className="flex gap-3 mt-3">
          <Chip
            icon={UserRound}
            active={profile.viaje === "solo"}
            onClick={() => setProfile((p) => ({ ...p, viaje: "solo" }))}
          >
            Solo/a
          </Chip>
          <Chip
            icon={Users}
            active={profile.viaje === "grupo"}
            onClick={() => setProfile((p) => ({ ...p, viaje: "grupo" }))}
          >
            En grupo
          </Chip>
        </div>
        {profile.viaje === "grupo" && (
          <p style={{ ...fontBody, fontSize: 13, color: C.textDim, marginTop: 8 }}>
            Puedes crear tu grupo o unirte a uno desde la pestaña <b>Grupos</b>.
          </p>
        )}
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
    </div>
  );
}
