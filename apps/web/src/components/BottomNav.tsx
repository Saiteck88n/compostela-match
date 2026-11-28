"use client";

import { MapPin, Sparkles, UserRound, Users, type LucideIcon } from "lucide-react";
import { C, fontBody } from "@/lib/tokens";
import type { TabKey } from "@compostela/core";

const TABS: { key: TabKey; label: string; icon: LucideIcon }[] = [
  { key: "perfil", label: "Perfil", icon: UserRound },
  { key: "ruta", label: "Ruta", icon: MapPin },
  { key: "descubre", label: "Descubre", icon: Sparkles },
  { key: "grupos", label: "Grupos", icon: Users },
];

export function BottomNav({
  tab,
  setTab,
}: {
  tab: TabKey;
  setTab: (t: TabKey) => void;
}) {
  return (
    <div
      className="flex items-center justify-between rounded-3xl p-1.5 mb-8"
      style={{
        background: C.card,
        border: `1px solid ${C.line}`,
        boxShadow: "0 6px 20px rgba(46,58,52,0.06)",
      }}
    >
      {TABS.map((t) => {
        const active = t.key === tab;
        const Icon = t.icon;
        return (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className="flex-1 flex flex-col items-center gap-1 py-2.5 rounded-2xl transition-all"
            style={{ background: active ? C.sky : "transparent" }}
          >
            {/* Pestaña activa = señal del Camino: amarillo sobre azul. */}
            <Icon size={17} color={active ? C.gold : C.textDim} />
            <span
              style={{
                ...fontBody,
                fontSize: 11,
                fontWeight: 700,
                color: active ? C.gold : C.textDim,
              }}
            >
              {t.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
