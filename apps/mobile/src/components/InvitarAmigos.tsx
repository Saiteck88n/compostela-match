import { C, URL_APP, tr } from "@compostela/core";
import { Share2 } from "lucide-react-native";
import { Platform, Share, Text, View } from "react-native";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { Boton, s } from "./ui";

/** Compartir la app: en el Camino, lo que más funciona es el boca a boca. */
export function InvitarAmigos() {
  async function compartir() {
    const texto = tr("Estoy usando Compostela Match para encontrar con quién caminar el Camino. ¡Únete!");
    try {
      if (Platform.OS === "web") {
        const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
        if (nav.share) {
          await nav.share({ title: "Compostela Match", text: texto, url: URL_APP });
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

  return (
    <View style={[s.tarjeta, { gap: 10, backgroundColor: C.goldSoft, borderColor: C.goldSoft }]}>
      <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text }}>{tr("Cuanta más gente, mejor Camino")}</Text>
      <Text style={t.cuerpo}>{tr("Invita a quien vaya a hacer el Camino: así tendrás con quién coincidir.")}</Text>
      <Boton variante="oro" icon={Share2} onPress={compartir}>
        {tr("Invitar a alguien")}
      </Boton>
    </View>
  );
}
