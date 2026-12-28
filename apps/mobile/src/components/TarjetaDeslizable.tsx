import { C, tr } from "@compostela/core";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Animated, PanResponder, Platform, Text, type ViewStyle } from "react-native";
import { F } from "@/lib/estilo";

/** A partir de cuánto desplazamiento (px) cuenta como decisión. */
const UMBRAL = 110;

/**
 * Tarjeta que se desliza: a la derecha «Caminar juntos», a la izquierda
 * «Pasar». Los botones de abajo siguen funcionando igual (y son la opción
 * accesible). Solo se activa con un gesto claramente horizontal, para no
 * estorbar al desplazar la pantalla hacia abajo.
 */
export function TarjetaDeslizable({
  children,
  idTarjeta,
  desactivada,
  onDeslizar,
}: {
  children: ReactNode;
  /** Al cambiar de tarjeta, vuelve al centro. */
  idTarjeta: string;
  desactivada?: boolean;
  onDeslizar: (hacia: "juntos" | "pasar") => void;
}) {
  const [x] = useState(() => new Animated.Value(0));

  useEffect(() => {
    x.setValue(0);
  }, [idTarjeta, x]);

  // Se rehace al cambiar los props; durante el arrastre no hay renders
  // (la posición va por Animated), así que el gesto no se corta.
  const gesto = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          !desactivada &&
          Math.abs(g.dx) > 12 &&
          Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => x.setValue(g.dx),
        onPanResponderRelease: (_, g) => {
          const lejos = Math.abs(g.dx) > UMBRAL || Math.abs(g.vx) > 0.8;
          if (lejos && g.dx !== 0) {
            const hacia = g.dx > 0 ? "juntos" : "pasar";
            Animated.timing(x, {
              toValue: g.dx > 0 ? 600 : -600,
              duration: 180,
              useNativeDriver: Platform.OS !== "web",
            }).start(() => onDeslizar(hacia));
          } else {
            Animated.spring(x, {
              toValue: 0,
              useNativeDriver: Platform.OS !== "web",
              friction: 6,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(x, {
            toValue: 0,
            useNativeDriver: Platform.OS !== "web",
          }).start();
        },
      }),
    [desactivada, onDeslizar, x],
  );

  const giro = x.interpolate({
    inputRange: [-300, 0, 300],
    outputRange: ["-10deg", "0deg", "10deg"],
  });
  const verJuntos = x.interpolate({
    inputRange: [20, UMBRAL],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const verPasar = x.interpolate({
    inputRange: [-UMBRAL, -20],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  return (
    <Animated.View
      {...gesto.panHandlers}
      // En el navegador, arrastrar con el ratón no debe seleccionar el texto.
      style={[{ transform: [{ translateX: x }, { rotate: giro }] }, SIN_SELECCION]}
    >
      {children}
      <Animated.View
        pointerEvents="none"
        style={[
          sello,
          {
            left: 16,
            borderColor: C.gold,
            opacity: verJuntos,
            transform: [{ rotate: "-12deg" }],
          },
        ]}
      >
        <Text style={[textoSello, { color: C.goldFuerte }]}>{tr("JUNTOS")}</Text>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          sello,
          {
            right: 16,
            borderColor: C.coral,
            opacity: verPasar,
            transform: [{ rotate: "12deg" }],
          },
        ]}
      >
        <Text style={[textoSello, { color: C.coralFuerte }]}>{tr("PASAR")}</Text>
      </Animated.View>
    </Animated.View>
  );
}

/** Solo existe en la web; React Native no lo tipa. */
const SIN_SELECCION = (Platform.OS === "web" ? { userSelect: "none" } : {}) as unknown as ViewStyle;

const sello = {
  position: "absolute" as const,
  top: 18,
  borderWidth: 3,
  borderRadius: 10,
  paddingHorizontal: 10,
  paddingVertical: 4,
  backgroundColor: "rgba(255,255,255,0.9)",
};
const textoSello = { fontFamily: F.display, fontSize: 22, letterSpacing: 1 };
