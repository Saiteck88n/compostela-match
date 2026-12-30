import { C, tr } from "@compostela/core";
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import { F, t } from "@/lib/estilo";
import { Boton, s } from "./ui";

/** Colores de los globos, en orden fijo, y el del signo para que se lea en claro y en oscuro. */
const colores = () => [
  { color: C.gold, tinta: C.onGold },
  ...[C.sky, C.coral, C.goldDark, C.skyDark].map((color) => ({ color, tinta: C.card })),
];
/** Con más, el cuadro se llena; el texto dice cuántos hay. */
const MAX_GLOBOS = 5;

function Globo({ n, color, tinta, onPress, desactivado }: { n: number; color: string; tinta: string; onPress: () => void; desactivado: boolean }) {
  const [y] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const paso = (toValue: number) =>
      Animated.timing(y, { toValue, duration: 1500 + n * 170, easing: Easing.inOut(Easing.sin), useNativeDriver: false });
    const flotar = Animated.loop(Animated.sequence([paso(-8), paso(0)]));
    flotar.start();
    return () => flotar.stop();
  }, [y, n]);
  return (
    <Pressable
      onPress={onPress}
      disabled={desactivado}
      accessibilityRole="button"
      accessibilityLabel={tr("Abrir el globo {n}", { n: n + 1 })}
      style={{ width: 60, minHeight: 104, alignItems: "center", paddingTop: 10 }}
    >
      <Animated.View style={{ alignItems: "center", transform: [{ translateY: y }] }}>
        <View style={{ width: 52, height: 62, borderRadius: 28, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: F.display, fontSize: 24, color: tinta }}>?</Text>
        </View>
        <View style={{ width: 8, height: 5, borderRadius: 2, backgroundColor: color }} />
        <View style={{ width: 1.5, height: 22, backgroundColor: C.textDim }} />
      </Animated.View>
    </Pressable>
  );
}

/**
 * «Quieren caminar contigo»: un globo por persona, sin decir quién es. El
 * servidor solo da el número; al tocar uno, elige él a quién enseña.
 */
export function Globos({
  cuantos,
  ocupado,
  onAbrir,
  onCerrar,
}: {
  cuantos: number;
  ocupado: boolean;
  onAbrir: () => void;
  onCerrar: () => void;
}) {
  return (
    <View style={[s.tarjeta, { alignItems: "center", gap: 12, padding: 20 }]}>
      <Text accessibilityRole="header" style={[t.titulo, { textAlign: "center" }]}>
        {tr("Quieren caminar contigo")}
      </Text>
      <Text style={[t.cuerpo, { textAlign: "center" }]}>
        {cuantos === 1
          ? tr("Hay una persona que te ha elegido. Toca el globo para ver quién es.")
          : tr("Hay {n} personas que te han elegido. Toca un globo para ver quién es.", { n: cuantos >= 9 ? "9+" : cuantos })}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 4 }}>
        {colores()
          .slice(0, Math.min(cuantos, MAX_GLOBOS))
          .map((c, n) => (
            <Globo key={n} n={n} {...c} onPress={onAbrir} desactivado={ocupado} />
          ))}
      </View>
      <Text style={[t.ayuda, { textAlign: "center" }]}>{tr("Si dices que no, no se lo contamos y no volverá a salir aquí.")}</Text>
      <Boton variante="texto" onPress={onCerrar}>
        {tr("Ahora no")}
      </Boton>
    </View>
  );
}
