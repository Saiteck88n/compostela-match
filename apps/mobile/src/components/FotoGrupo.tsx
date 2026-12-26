import { C, tr } from "@compostela/core";
import { Users } from "lucide-react-native";
import { Image, View } from "react-native";

/** Foto del grupo, o su icono si no tiene. */
export function FotoGrupo({ nombre, uri, lado = 48 }: { nombre: string; uri?: string; lado?: number }) {
  const forma = { width: lado, height: lado, borderRadius: lado / 4 };
  return uri ? (
    <Image source={{ uri }} accessibilityLabel={tr("Foto del grupo {grupo}", { grupo: nombre })} style={forma} />
  ) : (
    <View style={[forma, { backgroundColor: C.skySoft, alignItems: "center", justifyContent: "center" }]}>
      <Users size={lado / 2} color={C.skyDark} />
    </View>
  );
}
