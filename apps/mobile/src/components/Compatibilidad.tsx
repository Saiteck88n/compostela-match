import { C, tr } from "@compostela/core";
import { Text, View } from "react-native";
import { F } from "@/lib/estilo";

/** Barra de compatibilidad (0-100). En las tarjetas reales la calcula el servidor. */
export function Compatibilidad({ score }: { score: number }) {
  return (
    <View accessible accessibilityLabel={tr("Compatibilidad {score} por ciento", { score })}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
        <Text style={{ fontFamily: F.heavy, fontSize: 11, color: C.textDim }}>{tr("COMPATIBILIDAD")}</Text>
        <Text style={{ fontFamily: F.heavy, fontSize: 11, color: C.goldDark }}>{score}%</Text>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.cardSoft }}>
        <View style={{ height: 8, borderRadius: 4, width: `${score}%`, backgroundColor: C.gold }} />
      </View>
    </View>
  );
}
