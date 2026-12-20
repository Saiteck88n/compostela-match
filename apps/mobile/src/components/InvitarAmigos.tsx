import { C, tr } from "@compostela/core";
import { Share2 } from "lucide-react-native";
import { Text, View } from "react-native";
import { compartirTexto } from "@/lib/compartir";
import { F, t } from "@/lib/estilo";
import { Boton, s } from "./ui";

/** Compartir la app: en el Camino, lo que más funciona es el boca a boca. */
export function InvitarAmigos() {
  const compartir = () => compartirTexto(tr("Estoy usando Yagora para encontrar con quién caminar el Camino. ¡Únete!"));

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
