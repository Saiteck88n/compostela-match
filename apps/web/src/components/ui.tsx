"use client";

import {
  Bike,
  Camera,
  Church,
  Coffee,
  Footprints,
  MapPin,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { C, fontBody, fontDisplay } from "@/lib/tokens";
import type { IconoPoi, Modo, Parada } from "@compostela/core";

/** Cómo se pinta en la web cada clave de icono del núcleo. */
export const ICONO_POI: Record<IconoPoi, LucideIcon> = {
  iglesia: Church,
  camara: Camera,
  comida: Utensils,
  cafe: Coffee,
  lugar: MapPin,
};

export const ICONO_PARADA: Record<Parada, LucideIcon> = {
  comer: Utensils,
  beber: Coffee,
  fotos: Camera,
  historia: Church,
};

/** Botón-pastilla seleccionable, usado en todos los formularios. */
export function Chip({
  active,
  onClick,
  children,
  icon: Icon,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm transition-all"
      style={{
        border: `1.5px solid ${active ? C.gold : C.line}`,
        background: active ? C.goldSoft : C.card,
        color: active ? C.goldDark : C.textDim,
        ...fontBody,
        fontWeight: 700,
      }}
    >
      {Icon && <Icon size={15} />}
      {children}
    </button>
  );
}

export function ModoIcon({
  modo,
  size = 13,
  color,
}: {
  modo: Modo;
  size?: number;
  color?: string;
}) {
  return modo === "pie" ? (
    <Footprints size={size} color={color} />
  ) : (
    <Bike size={size} color={color} />
  );
}

/** Avatares solapados de los miembros de un grupo. */
export function AvatarStack({
  colors,
  size = 30,
}: {
  colors: string[];
  size?: number;
}) {
  return (
    <div className="flex" style={{ paddingLeft: 6 }}>
      {colors.map((c, i) => (
        <span
          key={i}
          className="rounded-full flex items-center justify-center"
          style={{
            width: size,
            height: size,
            background: c,
            border: `2px solid ${C.card}`,
            marginLeft: -8,
            color: C.card,
            fontSize: size * 0.4,
            ...fontDisplay,
          }}
        >
          {String.fromCharCode(65 + i)}
        </span>
      ))}
    </div>
  );
}
