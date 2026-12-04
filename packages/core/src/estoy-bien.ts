import { tr } from "./i18n";
import type { Stage } from "./types";

/**
 * «Estoy bien»: un mensaje para mandar a casa (WhatsApp, SMS…) con la etapa
 * del día. Sale del móvil por la app que elijas; a nuestro servidor no llega
 * nada. Nunca lleva tu posición exacta, solo la etapa.
 */
export function textoEstoyBien(etapa: Pick<Stage, "orden" | "from" | "to" | "km"> | null, llegado = false): string {
  if (!etapa) return tr("Estoy bien. ¡Buen Camino!");
  return llegado
    ? tr("Estoy bien: ya he llegado a {to} (etapa {n}). ¡Buen Camino!", { to: etapa.to, n: etapa.orden })
    : tr("Estoy bien. Hoy camino la etapa {n}: {from} → {to} ({km} km). Te escribo al llegar.", {
        n: etapa.orden,
        from: etapa.from,
        to: etapa.to,
        km: Math.round(etapa.km),
      });
}
