import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import {
  C,
  formatFecha,
  hoyISO,
  tr,
  localeApp,
} from "@compostela/core";
import { Calendar } from "lucide-react-native";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { F } from "@/lib/estilo";
import { s } from "./ui";

/*
 * Versión para Android e iOS. En web se usa campo-fecha.web.tsx (el selector
 * nativo no existe en el navegador).
 */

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
  etiqueta = tr("Elegir fecha"),
  minimo,
  maximo,
}: {
  valor: string;
  onCambio: (iso: string) => void;
  etiqueta?: string;
  /** Límites en ISO. Por defecto: desde hoy, sin máximo. */
  minimo?: string;
  maximo?: string;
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
          value={valor ? dateDesde(valor) : maximo ? dateDesde(maximo) : new Date()}
          mode="date"
          minimumDate={minimo ? dateDesde(minimo) : new Date()}
          maximumDate={maximo ? dateDesde(maximo) : undefined}
          display={Platform.OS === "ios" ? "inline" : "default"}
          accentColor={C.sky}
          onChange={alCambiar}
          locale={localeApp()}
        />
      )}
    </View>
  );
}
