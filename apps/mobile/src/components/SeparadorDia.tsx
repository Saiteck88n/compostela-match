import { C } from "@compostela/core";
import { Text, View } from "react-native";
import { F } from "@/lib/estilo";

/** Rótulo centrado con el día («Hoy», «Ayer»…) entre los mensajes de un chat. */
export function SeparadorDia({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <View style={{ alignSelf: "center", backgroundColor: C.goldSoft, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, marginTop: 8, marginBottom: 8 }}>
      <Text accessibilityRole="header" style={{ fontFamily: F.heavy, fontSize: 12, color: C.text }}>
        {texto}
      </Text>
    </View>
  );
}
