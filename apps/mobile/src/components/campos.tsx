import Slider from "@react-native-community/slider";
import { C, DIAS_BARRA, DIAS_MAX, DIAS_MIN, MARCAS_DIAS, diasMasDe20, tr } from "@compostela/core";
import { Pressable, Text, View } from "react-native";
import { F } from "@/lib/estilo";
import { s } from "./ui";

export { CampoFecha } from "./campo-fecha";

/**
 * Días disponibles: barra de 1 a 20 con marcas que se pueden pulsar y un último
 * tramo «más de 20». Si eliges más de 20, aparece un contador para afinar.
 */
export function CampoDias({
  valor,
  sugerido,
  onCambio,
}: {
  valor: number;
  /** Días que tardarías en la ruta entera a tu ritmo (para «más de 20»). */
  sugerido: number;
  onCambio: (n: number) => void;
}) {
  const masDe20 = valor > DIAS_BARRA;
  const elegir = (n: number) =>
    onCambio(n > DIAS_BARRA ? (masDe20 ? valor : diasMasDe20(sugerido)) : Math.max(DIAS_MIN, n));
  const marca = (n: number, texto: string, activa: boolean) => (
    <Pressable
      key={texto}
      onPress={() => elegir(n)}
      accessibilityRole="button"
      accessibilityLabel={n > DIAS_BARRA ? tr("Más de 20 días") : n === 1 ? tr("1 día") : tr("{n} días", { n })}
      hitSlop={8}
      style={{
        minWidth: 40,
        alignItems: "center",
        paddingVertical: 6,
        paddingHorizontal: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: activa ? C.gold : C.line,
        backgroundColor: activa ? C.goldSoft : C.card,
      }}
    >
      <Text style={{ fontFamily: activa ? F.heavy : F.body, fontSize: 13, color: activa ? C.goldDark : C.text }}>
        {texto}
      </Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Slider
          style={{ flex: 1, height: 40 }}
          minimumValue={DIAS_MIN}
          maximumValue={DIAS_BARRA + 1}
          step={1}
          value={Math.min(valor, DIAS_BARRA + 1)}
          onValueChange={elegir}
          minimumTrackTintColor={C.gold}
          maximumTrackTintColor={C.line}
          thumbTintColor={C.gold}
          accessibilityLabel={tr("Días disponibles")}
        />
        <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text, width: 66, textAlign: "right" }}>
          {valor === 1 ? tr("1 día") : tr("{n} días", { n: valor })}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {MARCAS_DIAS.map((n) => marca(n, String(n), valor === n))}
        {marca(DIAS_BARRA + 1, "+20", masDe20)}
      </View>
      {masDe20 && (
        <View style={{ marginTop: 6 }}>
          <CampoNumero
            valor={valor}
            min={DIAS_BARRA + 1}
            max={DIAS_MAX}
            onCambio={onCambio}
            etiqueta={tr("días")}
          />
        </View>
      )}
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
