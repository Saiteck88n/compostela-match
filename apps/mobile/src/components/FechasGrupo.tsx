import { DIAS_GRUPO_MAX, finAlMoverInicio, hoyISO, sumarDias, tr } from "@compostela/core";
import { Text, View } from "react-native";
import { t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { CampoFecha } from "./campos";

/** Inicio y fin previstos de un grupo (al crearlo y al cambiarlo). */
export function FechasGrupo({
  inicio,
  fin,
  onCambio,
}: {
  inicio: string;
  fin: string;
  onCambio: (inicio: string, fin: string) => void;
}) {
  const { perfil } = usePerfilSeguro();
  const hoy = hoyISO();
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 6 }}>
        <Text style={t.dim}>{tr("Fecha de inicio")}</Text>
        <CampoFecha
          valor={inicio}
          minimo={inicio && inicio < hoy ? inicio : hoy}
          etiqueta={tr("Fecha de inicio del grupo")}
          onCambio={(v) => onCambio(v, finAlMoverInicio(v, { inicio, fin }, perfil.dias))}
        />
      </View>
      {inicio ? (
        <View style={{ gap: 6 }}>
          <Text style={t.dim}>{tr("Fin previsto")}</Text>
          <CampoFecha
            valor={fin}
            minimo={inicio > hoy ? inicio : hoy}
            maximo={sumarDias(inicio, DIAS_GRUPO_MAX - 1)}
            etiqueta={tr("Fin previsto del grupo")}
            onCambio={(v) => onCambio(inicio, v)}
          />
          <Text style={[t.ayuda, { fontSize: 12.5 }]}>
            {tr("El grupo caduca un mes después del fin. Quien organiza puede cambiar las fechas.")}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
