import { tr } from "./i18n";

/** Gestos para el selfie de verificación (el servidor elige uno al azar). */
export type Gesto = "pulgar" | "mano" | "victoria" | "oreja" | "tres";

export function textoGesto(g: string): string {
  switch (g) {
    case "pulgar":
      return tr("Pulgar hacia arriba junto a la cara");
    case "mano":
      return tr("Mano abierta junto a la cara");
    case "victoria":
      return tr("Dos dedos en V junto a la cara");
    case "oreja":
      return tr("Una mano tocándote la oreja");
    case "tres":
      return tr("Tres dedos levantados junto a la cara");
    default:
      return tr("Sonríe mirando a la cámara");
  }
}
