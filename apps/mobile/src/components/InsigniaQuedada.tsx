import { C, tr } from "@compostela/core";
import { CalendarCheck } from "lucide-react-native";
import { Text, View } from "react-native";
import { F } from "@/lib/estilo";

/** «1 respuesta nueva a una quedada», para lectores de pantalla y para Grupos. */
export const textoRespuestas = (n: number) =>
  n === 1 ? tr("1 respuesta nueva a una quedada") : tr("{n} respuestas nuevas a quedadas", { n });

/** Icono, como el de mensajes nuevos, de que alguien ha contestado a una quedada. */
export function InsigniaQuedada({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 3,
        minWidth: 24,
        height: 24,
        borderRadius: 12,
        paddingHorizontal: 6,
        backgroundColor: C.coralFuerte,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <CalendarCheck size={13} color={C.blanco} />
      <Text style={{ fontFamily: F.heavy, fontSize: 12, color: C.blanco }}>{n > 9 ? "9+" : n}</Text>
    </View>
  );
}
