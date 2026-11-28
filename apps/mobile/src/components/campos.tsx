import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import Slider from "@react-native-community/slider";
import { C, formatFecha, hoyISO } from "@compostela/core";
import { Calendar } from "lucide-react-native";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { F } from "@/lib/estilo";
import { s } from "./ui";

function isoDesde(d: Date): string {
  return hoyISO(d);
}

function dateDesde(iso: string): Date {
  if (!iso) return new Date();
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Campo de fecha. Guarda y devuelve ISO ("2026-09-12"), igual que el
 * <input type="date"> de la web. No permite fechas pasadas.
 */
export function CampoFecha({
  valor,
  onCambio,
  etiqueta = "Elegir fecha",
}: {
  valor: string;
  onCambio: (iso: string) => void;
  etiqueta?: string;
}) {
  const [abierto, setAbierto] = useState(false);

  function alCambiar(e: DateTimePickerEvent, fecha?: Date) {
    // En Android el selector es un diálogo que se cierra solo.
    if (Platform.OS === "android") setAbierto(false);
    if (e.type === "set" && fecha) onCambio(isoDesde(fecha));
  }

  return (
    <View>
      <Pressable
        onPress={() => setAbierto((a) => !a)}
        accessibilityRole="button"
        accessibilityLabel={valor ? `Fecha: ${formatFecha(valor)}` : etiqueta}
        style={[s.campo, { flexDirection: "row", alignItems: "center", gap: 8 }]}
      >
        <Calendar size={16} color={C.textDim} />
        <Text style={{ fontFamily: valor ? F.bold : F.body, fontSize: 14, color: valor ? C.text : C.textDim }}>
          {valor ? formatFecha(valor) : etiqueta}
        </Text>
      </Pressable>
      {abierto && (
        <DateTimePicker
          value={dateDesde(valor)}
          mode="date"
          minimumDate={new Date()}
          display={Platform.OS === "ios" ? "inline" : "default"}
          accentColor={C.sky}
          onChange={alCambiar}
          locale="es-ES"
        />
      )}
    </View>
  );
}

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
        accessibilityLabel="Días disponibles"
      />
      <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text, width: 66, textAlign: "right" }}>
        {valor} días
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
        accessibilityLabel={`${delta > 0 ? "Sumar" : "Restar"} ${etiqueta}`}
        hitSlop={6}
        style={{
          width: 36,
          height: 36,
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
