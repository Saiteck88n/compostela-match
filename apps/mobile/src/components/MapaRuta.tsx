import { enlaceGoogleMaps, puntosDeRuta, tr } from "@compostela/core";
import { Map as IconoMapa } from "lucide-react-native";
import { Linking, Text, View } from "react-native";
import { t } from "@/lib/estilo";
import { Boton } from "./ui";

/**
 * En el móvil nativo todavía no pintamos el mapa dentro de la app: abrimos el
 * recorrido en Google Maps, que ya sabe dónde estás sin que lo sepamos nosotros.
 */
export function MapaRuta({
  rutaId,
}: {
  rutaId: string;
  destacada?: number | null;
  alto?: number;
  onSugerirEtapa?: (orden: number) => void;
  recuentos?: Map<number, number>;
}) {
  const puntos = puntosDeRuta(rutaId);
  if (puntos.length < 2) return null;
  return (
    <View style={{ gap: 8 }}>
      <Boton
        variante="suave"
        icon={IconoMapa}
        onPress={() => Linking.openURL(enlaceGoogleMaps(puntos[0], puntos[puntos.length - 1])).catch(() => {})}
      >
        {tr("Ver el recorrido en Google Maps")}
      </Boton>
      <Text style={[t.ayuda, { fontSize: 11.5 }]}>{tr("Se abre Google Maps con la ruta a pie.")}</Text>
    </View>
  );
}
