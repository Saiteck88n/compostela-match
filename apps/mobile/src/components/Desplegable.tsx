import { C } from "@compostela/core";
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useBorrador } from "@/lib/borrador";
import { F, t } from "@/lib/estilo";
import { s } from "./ui";

/** Grupo de ajustes: se ve el título y lo elegido, y al pulsarlo se abre. */
export function Desplegable({
  clave,
  titulo,
  resumen,
  icon: Icon,
  children,
}: {
  /** Para recordar si está abierto (p. ej. al cambiar de idioma). */
  clave: string;
  titulo: string;
  resumen?: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  const [abierto, setAbierto] = useBorrador(`desplegable.${clave}`, false);
  // Una vez abierto se queda montado: al cerrarlo no se pierde lo que se estaba escribiendo.
  const [montado, setMontado] = useState(abierto);
  const Flecha = abierto ? ChevronUp : ChevronDown;
  return (
    <View style={[s.tarjeta, { padding: 0 }]}>
      <Pressable
        onPress={() => {
          setMontado(true);
          setAbierto((a) => !a);
        }}
        accessibilityRole="button"
        accessibilityLabel={titulo}
        accessibilityState={{ expanded: abierto }}
        aria-expanded={abierto}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, opacity: pressed ? 0.75 : 1 })}
      >
        <Icon size={20} color={C.goldDark} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.heavy, fontSize: 16, color: C.text }}>{titulo}</Text>
          {resumen && !abierto ? (
            <Text style={t.ayuda} numberOfLines={1}>
              {resumen}
            </Text>
          ) : null}
        </View>
        <Flecha size={20} color={C.textDim} />
      </Pressable>
      {montado && (
        <View style={{ display: abierto ? "flex" : "none", paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4, gap: 20 }}>{children}</View>
      )}
    </View>
  );
}
