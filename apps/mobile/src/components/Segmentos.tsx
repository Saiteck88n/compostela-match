import { C } from "@compostela/core";
import { useLocalSearchParams, router } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { F } from "@/lib/estilo";

export type Segmento<K extends string> = { k: K; l: string; Icon: LucideIcon; insignia?: number };

/** Selector de secciones dentro de una pestaña (p. ej. «Personas · Grupos»). */
export function Segmentos<K extends string>({
  opciones,
  valor,
  alCambiar,
}: {
  opciones: Segmento<K>[];
  valor: K;
  alCambiar: (k: K) => void;
}) {
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: "row", gap: 6, backgroundColor: C.cardSoft, borderRadius: 14, padding: 4, marginBottom: 20 }}
    >
      {opciones.map(({ k, l, Icon, insignia }) => {
        const activa = valor === k;
        return (
          <Pressable
            key={k}
            onPress={() => alCambiar(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 11,
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 6,
              backgroundColor: activa ? C.card : "transparent",
            }}
          >
            <Icon size={15} color={activa ? C.text : C.textDim} />
            <Text style={{ fontFamily: F.heavy, fontSize: 13, color: activa ? C.text : C.textDim }}>{l}</Text>
            {insignia ? (
              <View style={{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: C.coralFuerte, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: F.heavy, fontSize: 10, color: C.blanco }}>{insignia > 9 ? "9+" : insignia}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Sección elegida, guardada en la dirección (`?ver=grupos`): así un enlace
 * puede abrir directamente la sección que toca.
 */
export function useSeccion<K extends string>(validas: readonly K[], porDefecto: K): [K, (k: K) => void] {
  const { ver } = useLocalSearchParams<{ ver?: string }>();
  const actual = validas.includes(ver as K) ? (ver as K) : porDefecto;
  return [actual, (k: K) => router.setParams({ ver: k })];
}
