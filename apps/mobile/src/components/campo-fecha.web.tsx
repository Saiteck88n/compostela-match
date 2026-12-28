import {
  C,
  hoyISO,
  tr,
} from "@compostela/core";
import { useState } from "react";
import { F } from "@/lib/estilo";

/**
 * Versión web del campo de fecha: el selector nativo de Android/iOS no existe
 * en el navegador, así que usamos el <input type="date"> del propio navegador.
 * Guarda y devuelve ISO ("2026-09-12") y no permite fechas pasadas.
 */
export function CampoFecha({
  valor,
  onCambio,
  etiqueta = tr("Elegir fecha"),
  minimo,
  maximo,
}: {
  valor: string;
  onCambio: (iso: string) => void;
  etiqueta?: string;
  /** Límites en ISO. Por defecto: desde hoy, sin máximo. */
  minimo?: string;
  maximo?: string;
}) {
  const min = minimo ?? hoyISO();
  // Al teclear el año salen fechas a medias (0002-05-12): se ven, pero no se guardan.
  const [aMedias, setAMedias] = useState<string | null>(null);
  return (
    <input
      type="date"
      value={aMedias ?? valor}
      onBlur={() => setAMedias(null)}
      min={min}
      max={maximo}
      aria-label={etiqueta}
      onChange={(e) => {
        const v = e.target.value;
        if (v && v < min) return setAMedias(v);
        setAMedias(null);
        onCambio(v);
      }}
      style={{
        backgroundColor: C.cardSoft,
        fontFamily: F.body,
        fontSize: 16, // 16 px: evita el zoom de Safari en el iPhone
        color: valor ? C.text : C.textDim,
        border: `1px solid ${C.line}`,
        borderRadius: 12,
        padding: "12px 16px",
        width: "100%",
        boxSizing: "border-box",
      }}
    />
  );
}
