import { URL_APP, tr } from "@compostela/core";
import { Platform, Share } from "react-native";
import { avisar } from "./dialogos";

/** Comparte un texto con el enlace de la app (WhatsApp, Instagram…); en web lo copia si no se puede compartir. */
export async function compartirTexto(texto: string) {
  try {
    if (Platform.OS === "web") {
      const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
      if (nav.share) {
        await nav.share({ title: "Yagora", text: texto, url: URL_APP });
        return;
      }
      await navigator.clipboard.writeText(`${texto} ${URL_APP}`);
      avisar(tr("Enlace copiado"), tr("Pégalo en WhatsApp o donde quieras."));
      return;
    }
    await Share.share({ message: `${texto} ${URL_APP}` });
  } catch {
    // Cancelado por el usuario: no pasa nada.
  }
}
