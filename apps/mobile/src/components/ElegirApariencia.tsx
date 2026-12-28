import { tr } from "@compostela/core";
import { useState } from "react";
import { Text, View } from "react-native";
import { avisar } from "@/lib/dialogos";
import { t } from "@/lib/estilo";
import { aparienciaElegida, elegirApariencia, type Apariencia } from "@/lib/tema";
import { Chip, Fila } from "./ui";

export function ElegirApariencia() {
  const [valor, setValor] = useState<Apariencia>(aparienciaElegida);
  const opciones: { k: Apariencia; l: string }[] = [
    { k: "auto", l: tr("Como el móvil") },
    { k: "claro", l: tr("Claro") },
    { k: "oscuro", l: tr("Oscuro") },
  ];
  function elegir(k: Apariencia) {
    setValor(k);
    elegirApariencia(k).catch(() =>
      avisar(tr("No se ha podido cambiar ahora"), tr("Cierra la app y vuelve a abrirla para ver los colores nuevos.")),
    );
  }
  return (
    <View>
      <Text style={t.etiqueta}>{tr("COLORES DE LA APP")}</Text>
      <Fila style={{ marginTop: 12 }}>
        {opciones.map((o) => (
          <Chip key={o.k} active={valor === o.k} onPress={() => elegir(o.k)}>
            {o.l}
          </Chip>
        ))}
      </Fila>
    </View>
  );
}
