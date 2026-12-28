import { tr } from "@compostela/core";
import { Globe, Lock } from "lucide-react-native";
import { Text, View } from "react-native";
import { t } from "@/lib/estilo";
import { Chip, Fila } from "./ui";

/** Quien organiza elige si el grupo sale en Descubre o solo se entra con invitación. */
export function PrivacidadGrupo({ privado, onCambio }: { privado: boolean; onCambio: (privado: boolean) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={t.dim}>{tr("Quién puede encontrarlo")}</Text>
      <Fila>
        <Chip icon={Globe} active={!privado} onPress={() => onCambio(false)}>
          {tr("Público")}
        </Chip>
        <Chip icon={Lock} active={privado} onPress={() => onCambio(true)}>
          {tr("Privado")}
        </Chip>
      </Fila>
      <Text style={t.ayuda}>
        {privado
          ? tr("No sale en Descubre y nadie puede pedir plaza. Solo entra quien invites o tenga tu enlace.")
          : tr("Sale en Descubre. Cualquiera puede pedir plaza y tú decides quién entra.")}
      </Text>
    </View>
  );
}
