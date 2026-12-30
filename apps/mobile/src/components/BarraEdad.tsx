import { C, TRAMOS_EDAD, edadesDeRango, moverRango, tr, type RangoEdad } from "@compostela/core";
import { useRef, useState } from "react";
import { Platform, Text, View, type GestureResponderEvent, type ViewProps, type ViewStyle } from "react-native";
import { F } from "@/lib/estilo";

const BOLA = 28;
/** Zona que se puede tocar alrededor de cada bola. */
const TOQUE = 44;
const PASOS = TRAMOS_EDAD.length;
/** En el navegador, arrastrar una bola no debe mover la página ni seleccionar texto. */
const SIN_DESPLAZAR = (Platform.OS === "web" ? { touchAction: "none", userSelect: "none", cursor: "grab" } : null) as ViewStyle | null;

/** Barra de edad con dos bolas, de 18 a +66. Con el teclado se mueve con las flechas. */
export function BarraEdad({ valor, onCambio }: { valor: RangoEdad; onCambio: (r: RangoEdad) => void }) {
  const [ancho, setAncho] = useState(0);
  /** Mientras se arrastra, la bola sigue al dedo; al soltar se coloca en su sitio. */
  const [arrastre, setArrastre] = useState<{ bola: keyof RangoEdad; x: number } | null>(null);
  const inicio = useRef({ dedo: 0, x: 0 });
  const util = Math.max(ancho - BOLA, 1);
  const enBarra = (paso: number) => (paso / PASOS) * util;
  const edades = edadesDeRango(valor);
  const x = {
    desde: arrastre?.bola === "desde" ? arrastre.x : enBarra(valor.desde),
    hasta: arrastre?.bola === "hasta" ? arrastre.x : enBarra(valor.hasta),
  };

  function bola(cual: keyof RangoEdad) {
    const min = cual === "desde" ? 0 : valor.desde + 1;
    const max = cual === "desde" ? valor.hasta - 1 : PASOS;
    const mover = (paso: number) => onCambio(moverRango(valor, cual, paso));
    const teclado = {
      onKeyDown: (e: { key: string; preventDefault: () => void }) => {
        const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        mover(valor[cual] + d);
      },
    };
    return (
      <View
        accessible
        focusable
        accessibilityRole="adjustable"
        accessibilityLabel={cual === "desde" ? tr("Edad mínima") : tr("Edad máxima")}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={valor[cual]}
        aria-valuetext={cual === "desde" ? edades.min : edades.max}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => mover(valor[cual] + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e: GestureResponderEvent) => {
          inicio.current = { dedo: e.nativeEvent.pageX, x: enBarra(valor[cual]) };
          setArrastre({ bola: cual, x: inicio.current.x });
        }}
        onResponderMove={(e: GestureResponderEvent) => {
          const libre = inicio.current.x + e.nativeEvent.pageX - inicio.current.dedo;
          const nueva = Math.max(enBarra(min), Math.min(libre, enBarra(max)));
          setArrastre({ bola: cual, x: nueva });
          const paso = Math.round((nueva / util) * PASOS);
          if (paso !== valor[cual]) mover(paso);
        }}
        onResponderRelease={() => setArrastre(null)}
        onResponderTerminate={() => setArrastre(null)}
        style={[
          { position: "absolute", left: x[cual] - (TOQUE - BOLA) / 2, top: 0, width: TOQUE, height: TOQUE, alignItems: "center", justifyContent: "center" },
          SIN_DESPLAZAR,
        ]}
        {...((Platform.OS === "web" ? teclado : null) as ViewProps | null)}
      >
        <View style={{ width: BOLA, height: BOLA, borderRadius: BOLA / 2, backgroundColor: C.gold, borderWidth: 3, borderColor: C.card, boxShadow: "0 1px 4px rgba(0, 0, 0, 0.35)" }} />
      </View>
    );
  }

  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontFamily: F.heavy, fontSize: 16, color: C.text }}>
        {valor.desde === 0 && valor.hasta === PASOS
          ? tr("Todas las edades")
          : valor.hasta === PASOS
            ? tr("De {min} años en adelante", { min: edades.min })
            : tr("De {min} a {max} años", edades)}
      </Text>
      <View style={{ height: TOQUE, justifyContent: "center" }} onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: C.line, marginHorizontal: BOLA / 2 }} />
        <View style={{ position: "absolute", left: x.desde + BOLA / 2, width: Math.max(x.hasta - x.desde, 0), height: 6, borderRadius: 3, backgroundColor: C.gold }} />
        {ancho > 0 && bola("desde")}
        {ancho > 0 && bola("hasta")}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.textDim }}>18</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.textDim }}>+66</Text>
      </View>
    </View>
  );
}
