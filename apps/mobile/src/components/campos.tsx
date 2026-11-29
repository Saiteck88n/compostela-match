import Slider from "@react-native-community/slider";
import { C, tr } from "@compostela/core";
import { Pressable, Text, View } from "react-native";
import { F } from "@/lib/estilo";
import { s } from "./ui";

export { CampoFecha } from "./campo-fecha";

/** Deslizador de días disponibles. */
export function CampoDias({
  valor,
  min,
  max,
  onCambio,
}: {
  valor: number;
  min: number;
  max: number;
  onCambio: (n: number) => void;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Slider
        style={{ flex: 1, height: 40 }}
        minimumValue={min}
        maximumValue={max}
        step={1}
        value={valor}
        onValueChange={onCambio}
        minimumTrackTintColor={C.gold}
        maximumTrackTintColor={C.line}
        thumbTintColor={C.gold}
        accessibilityLabel={tr("Días disponibles")}
      />
      <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text, width: 66, textAlign: "right" }}>
        {tr("{n} días", { n: valor })}
      </Text>
    </View>
  );
}

/** Contador +/− para números pequeños (edad, plazas). */
export function CampoNumero({
  valor,
  min,
  max,
  onCambio,
  etiqueta,
}: {
  valor: number;
  min: number;
  max: number;
  onCambio: (n: number) => void;
  etiqueta: string;
}) {
  const boton = (texto: string, delta: number) => {
    const siguiente = valor + delta;
    const deshabilitado = siguiente < min || siguiente > max;
    return (
      <Pressable
        onPress={() => onCambio(siguiente)}
        disabled={deshabilitado}
        accessibilityRole="button"
        accessibilityLabel={delta > 0 ? tr("Sumar {etiqueta}", { etiqueta }) : tr("Restar {etiqueta}", { etiqueta })}
        hitSlop={6}
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          backgroundColor: C.card,
          borderWidth: 1,
          borderColor: C.line,
          alignItems: "center",
          justifyContent: "center",
          opacity: deshabilitado ? 0.4 : 1,
        }}
      >
        <Text style={{ fontFamily: F.heavy, fontSize: 18, color: C.text }}>{texto}</Text>
      </Pressable>
    );
  };
  return (
    <View
      accessibilityLabel={`${etiqueta}: ${valor}`}
      style={[s.campo, { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 }]}
    >
      {boton("−", -1)}
      <Text style={{ fontFamily: F.heavy, fontSize: 16, color: C.text, minWidth: 28, textAlign: "center" }}>
        {valor}
      </Text>
      {boton("+", 1)}
    </View>
  );
}
