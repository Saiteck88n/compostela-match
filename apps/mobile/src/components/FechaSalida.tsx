import { C } from "@compostela/core";
import { Text, View } from "react-native";
import { CampoFecha } from "./campos";
import { Chip } from "./ui";
import { t } from "@/lib/estilo";

/**
 * Fecha de salida opcional: se puede entrar solo a mirar y ponerla después.
 * Sin fecha se ve a la gente de tu ruta, pero sin calcular coincidencias.
 */
export function FechaSalida({ valor, onCambio }: { valor: string; onCambio: (iso: string) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <CampoFecha valor={valor} onCambio={onCambio} etiqueta="Fecha de salida" />
      <View style={{ flexDirection: "row" }}>
        <Chip active={!valor} onPress={() => onCambio("")}>
          Aún no lo sé
        </Chip>
      </View>
      {!valor && (
        <Text style={[t.ayuda, { fontSize: 12.5, color: C.textDim }]}>
          Puedes entrar solo a mirar. Cuando pongas la fecha te enseñaremos con quién coincides cada semana.
        </Text>
      )}
    </View>
  );
}
