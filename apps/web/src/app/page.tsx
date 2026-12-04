import { TEMA } from "@compostela/core";
import { PortadaClasica } from "@/components/PortadaClasica";
import { PortadaFlecha } from "@/components/PortadaFlecha";

/**
 * Portada pública. Según el tema (NEXT_PUBLIC_TEMA; ver packages/core/src/tokens.ts):
 * «flecha» (por defecto) o «clasico» (la de antes).
 */
export default function Portada() {
  return TEMA === "clasico" ? <PortadaClasica /> : <PortadaFlecha />;
}
