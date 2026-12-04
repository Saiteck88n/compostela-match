import { textoEstoyBien, tr, type Stage } from "@compostela/core";
import { HeartHandshake } from "lucide-react-native";
import { Linking, Platform, Share } from "react-native";
import { avisar } from "@/lib/dialogos";
import { Boton } from "./ui";

/**
 * «Estoy bien»: abre el menú de compartir (o WhatsApp) con un mensaje para
 * casa con la etapa de hoy. Gratis siempre: es seguridad. No pasa por
 * nuestro servidor y no lleva tu ubicación.
 */
export function EstoyBien({ etapa, llegado }: { etapa: Stage | null; llegado: boolean }) {
  async function enviar() {
    const texto = textoEstoyBien(etapa, llegado);
    try {
      if (Platform.OS === "web") {
        const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
        if (nav.share) {
          await nav.share({ text: texto });
          return;
        }
        // Escritorio sin menú de compartir: WhatsApp Web con el texto listo.
        await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(texto)}`);
        return;
      }
      await Share.share({ message: texto });
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return;
      avisar(tr("No se ha podido abrir"), texto);
    }
  }

  return (
    <Boton variante="suave" icon={HeartHandshake} onPress={enviar}>
      {tr("Avisar a casa: estoy bien")}
    </Boton>
  );
}
