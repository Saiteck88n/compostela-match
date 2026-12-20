import { TEMA } from "@compostela/core";
import type { Metadata } from "next";
import { PortadaClasica } from "@/components/PortadaClasica";
import { PortadaFlecha } from "@/components/PortadaFlecha";
import { alternativas } from "@/i18n";

export const metadata: Metadata = { alternates: alternativas("es", "/") };

/**
 * Portada pública en español. Según el tema (NEXT_PUBLIC_TEMA; ver
 * packages/core/src/tokens.ts): «flecha» (por defecto) o «clasico» (la de
 * antes, solo en español). Los demás idiomas están en app/[idioma].
 */
export default function Portada() {
  return TEMA === "clasico" ? <PortadaClasica /> : <PortadaFlecha idioma="es" />;
}
