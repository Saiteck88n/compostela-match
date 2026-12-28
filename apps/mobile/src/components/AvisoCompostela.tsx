import { C, compostela, tr, type Modo } from "@compostela/core";
import { Award } from "lucide-react-native";
import { Text, View } from "react-native";
import { t } from "@/lib/estilo";
import { Boton, s } from "./ui";

/** ¿Desde donde sales llegas a los km que pide la Compostela? Si no, propone otra salida. */
export function AvisoCompostela({
  rutaId,
  etapa,
  modo,
  onEmpezarEn,
}: {
  rutaId: string;
  etapa: number;
  modo: Modo;
  onEmpezarEn: (etapa: number) => void;
}) {
  const c = compostela(rutaId, etapa, modo);
  if (!c) return null;
  const minimo =
    modo === "bici"
      ? tr("Para la Compostela en bici hacen falta 200 km.")
      : tr("Para la Compostela a pie hacen falta 100 km.");
  const tuyos = tr("Desde {pueblo} hay unos {km} km a Santiago.", { pueblo: c.desde, km: c.km });
  const llega = c.estado === "llega";
  return (
    <View style={[s.tarjeta, { gap: 8, padding: 14, backgroundColor: llega ? C.cardSoft : C.goldSoft, borderColor: llega ? C.line : C.gold }]}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
        <Award size={18} color={llega ? C.sky : C.goldDark} style={{ marginTop: 1 }} />
        <Text style={[t.ayuda, { flex: 1, fontSize: 13, color: C.text }]}>
          {tuyos} {minimo}{" "}
          {llega
            ? tr("Acuérdate de sellar tu credencial de papel al empezar y al acabar cada día.")
            : c.estado === "justo"
              ? tr("Va muy justo y cada guía mide distinto: confírmalo en la Oficina del Peregrino antes de salir.")
              : c.sugerida
                ? tr("Puedes hacerlo igual, pero no te la darían.")
                : tr("Puedes hacerlo igual, pero esta ruta se queda corta: no te la darían.")}
        </Text>
      </View>
      {c.sugerida ? (
        <Boton variante="suave" onPress={() => onEmpezarEn(c.sugerida!.etapa)}>
          {tr("Empezar en {pueblo} ({km} km)", { pueblo: c.sugerida.pueblo, km: c.sugerida.km })}
        </Boton>
      ) : null}
    </View>
  );
}
