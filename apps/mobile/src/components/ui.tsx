import {
  C,
  type IconoPoi,
  type Modo,
  type Parada,
  tr,
} from "@compostela/core";
import {
  Bike,
  Camera,
  Check,
  ChevronDown,
  Church,
  Coffee,
  Footprints,
  MapPin,
  Utensils,
  type LucideIcon,
} from "lucide-react-native";
import { useRef, useState, type ReactNode } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { F, t } from "@/lib/estilo";

/** Cómo se pinta en el móvil cada clave de icono del núcleo. */
export const ICONO_POI: Record<IconoPoi, LucideIcon> = {
  iglesia: Church,
  camara: Camera,
  comida: Utensils,
  cafe: Coffee,
  lugar: MapPin,
};

export const ICONO_PARADA: Record<Parada, LucideIcon> = {
  comer: Utensils,
  beber: Coffee,
  fotos: Camera,
  historia: Church,
};

/** Botón-pastilla seleccionable, usado en todos los formularios. */
export function Chip({
  active,
  onPress,
  children,
  icon: Icon,
}: {
  active: boolean;
  onPress: () => void;
  children: string;
  icon?: LucideIcon;
}) {
  const color = active ? C.goldDark : C.textDim;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      // En web accessibilityState no llega al HTML: lo indicamos con ARIA.
      aria-selected={active}
      style={({ pressed }) => [
        s.chip,
        {
          borderColor: active ? C.gold : C.line,
          backgroundColor: active ? C.goldSoft : C.card,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      {Icon && <Icon size={15} color={color} />}
      <Text style={{ fontFamily: F.bold, fontSize: 14, color }}>{children}</Text>
    </Pressable>
  );
}

/** Fila de chips que salta de línea. */
export function Fila({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.fila, style]}>{children}</View>;
}

/** Opción de una sola elección, con título y explicación. */
export function OpcionCard({
  titulo,
  descripcion,
  active,
  onPress,
}: {
  titulo: string;
  descripcion?: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      aria-checked={active}
      style={[
        s.opcion,
        { borderColor: active ? C.sky : C.line, backgroundColor: active ? C.skySoft : C.card },
      ]}
    >
      <View
        style={[
          s.check,
          { borderColor: active ? C.sky : C.line, backgroundColor: active ? C.marca : "transparent" },
        ]}
      >
        {active && <Check size={13} color={C.gold} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.heavy, fontSize: 14, color: active ? C.skyDark : C.text }}>
          {titulo}
        </Text>
        {descripcion ? <Text style={t.ayuda}>{descripcion}</Text> : null}
      </View>
    </Pressable>
  );
}

/** Bloque de formulario: etiqueta, ayuda opcional y contenido. */
export function Pregunta({
  titulo,
  ayuda,
  children,
}: {
  titulo: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <View>
      <Text style={t.etiqueta}>{titulo.toUpperCase()}</Text>
      {ayuda && <Text style={[t.ayuda, { marginTop: 2 }]}>{ayuda}</Text>}
      <View style={{ marginTop: 12 }}>{children}</View>
    </View>
  );
}

/** Etiqueta informativa, no pulsable. */
export function Etiqueta({
  children,
  fondo = C.cardSoft,
  color = C.textDim,
}: {
  children: string;
  fondo?: string;
  color?: string;
}) {
  return (
    <View style={[s.etiqueta, { backgroundColor: fondo }]}>
      <Text style={{ fontFamily: F.heavy, fontSize: 11.5, color }}>{children}</Text>
    </View>
  );
}

export function Campo(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={C.textDim}
      {...props}
      style={[s.campo, props.multiline && { minHeight: 84, textAlignVertical: "top" }, props.style]}
    />
  );
}

export function Boton({
  children,
  onPress,
  variante = "oscuro",
  disabled,
  icon: Icon,
  iconDerecha: IconDer,
  style,
  accessibilityLabel,
}: {
  children: string;
  onPress: () => void;
  /** «textoClaro» es «texto» sobre fondo oscuro. */
  variante?: "oscuro" | "oro" | "suave" | "texto" | "textoClaro";
  disabled?: boolean;
  icon?: LucideIcon;
  iconDerecha?: LucideIcon;
  style?: ViewStyle;
  /** Solo si el texto del botón no basta (p. ej. varios «Invitar» seguidos). */
  accessibilityLabel?: string;
}) {
  const fondo = { oscuro: C.text, oro: C.gold, suave: C.cardSoft, texto: "transparent", textoClaro: "transparent" }[variante];
  const color = { oscuro: C.card, oro: C.onGold, suave: C.text, texto: C.textDim, textoClaro: C.skySoft }[variante];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        s.boton,
        { backgroundColor: fondo, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {Icon && <Icon size={16} color={color} />}
      <Text style={{ fontFamily: F.heavy, fontSize: variante.startsWith("texto") ? 12.5 : 15, color }}>
        {children}
      </Text>
      {IconDer && <IconDer size={16} color={color} />}
    </Pressable>
  );
}

export function ModoIcon({ modo, size = 13, color }: { modo: Modo; size?: number; color?: string }) {
  return modo === "pie" ? <Footprints size={size} color={color} /> : <Bike size={size} color={color} />;
}

/** Avatares solapados de los miembros de un grupo. */
export function AvatarStack({ colors, size = 30 }: { colors: readonly string[]; size?: number }) {
  return (
    <View style={{ flexDirection: "row", paddingLeft: 8 }}>
      {colors.map((c, i) => (
        <View
          key={i}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: c,
            borderWidth: 2,
            borderColor: C.card,
            marginLeft: -8,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontFamily: F.display, color: C.blanco, fontSize: size * 0.4 }}>
            {String.fromCharCode(65 + i)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Desplegable nativo-friendly: muestra el valor y abre una lista a pantalla
 * completa. Sustituye al <select> de la web.
 */
export function Selector<T extends string | number>({
  valor,
  opciones,
  onCambio,
  titulo,
}: {
  valor: T;
  opciones: { valor: T; etiqueta: string }[];
  onCambio: (v: T) => void;
  titulo: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const listaRef = useRef<FlatList<{ valor: T; etiqueta: string }>>(null);
  /** Ya se ha bajado hasta la opción marcada en esta apertura. */
  const bajado = useRef(false);
  const actual = opciones.find((o) => o.valor === valor)?.etiqueta ?? "";
  return (
    <>
      <Pressable
        onPress={() => {
          bajado.current = false;
          setAbierto(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${titulo}: ${actual}`}
        style={s.selector}
      >
        <Text style={{ fontFamily: F.bold, fontSize: 14.5, color: C.text, flex: 1 }}>{actual}</Text>
        <ChevronDown size={18} color={C.textDim} />
      </Pressable>
      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <View style={s.modalCabecera}>
            <Text style={t.titulo}>{titulo}</Text>
            <Pressable onPress={() => setAbierto(false)} accessibilityRole="button" hitSlop={12} style={{ minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "flex-end" }}>
              <Text style={{ fontFamily: F.heavy, color: C.sky, fontSize: 15 }}>{tr("Cerrar")}</Text>
            </Pressable>
          </View>
          <FlatList
            data={opciones}
            // Se pintan todas (como mucho unas 40) para poder volver arriba, y
            // al abrir se baja hasta la marcada (útil con 30+ etapas). Con
            // initialScrollIndex las anteriores no se pintaban y no se podía
            // volver a elegirlas (p. ej. el idioma).
            initialNumToRender={opciones.length}
            onContentSizeChange={() => {
              const i = opciones.findIndex((o) => o.valor === valor);
              if (i > 0 && !bajado.current) {
                bajado.current = true;
                listaRef.current?.scrollToIndex({ index: i, animated: false, viewPosition: 0.3 });
              }
            }}
            onScrollToIndexFailed={({ index, averageItemLength }) =>
              listaRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false })
            }
            ref={listaRef}
            keyExtractor={(o) => String(o.valor)}
            contentContainerStyle={{ padding: 16, gap: 8 }}
            renderItem={({ item }) => (
              <OpcionCard
                titulo={item.etiqueta}
                active={item.valor === valor}
                onPress={() => {
                  onCambio(item.valor);
                  setAbierto(false);
                }}
              />
            )}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

export const s = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  fila: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  opcion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  etiqueta: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  campo: {
    backgroundColor: C.cardSoft,
    fontFamily: F.body,
    // 16 px como mínimo: con menos, Safari en el iPhone amplía la página al escribir
    // y la pantalla queda cortada por la derecha.
    fontSize: 16,
    color: C.text,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  boton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
  },
  selector: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  modalCabecera: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  tarjeta: {
    backgroundColor: C.card,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 24,
    padding: 16,
  },
});
