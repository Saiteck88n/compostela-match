import { LOGO } from "@compostela/core";
import Svg, { G, Path, Rect } from "react-native-svg";

// Símbolo de Yagora: dos caminos que se unen y siguen juntos hacia la flecha
// amarilla. Mismo dibujo que docs/marca/yagora-icono.svg (colores de la marca,
// fijos en los dos temas).
export function Simbolo({ tam = 30 }: { tam?: number }) {
  return (
    <Svg width={tam} height={tam} viewBox="0 0 1024 1024" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect width="1024" height="1024" rx="230" fill={LOGO.fondo} />
      <G fill="none" stroke={LOGO.flecha} strokeWidth="96" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M318 296 Q 410 386 512 498" />
        <Path d="M512 498 Q 506 616 512 736" />
        <Path d="M512 498 Q 600 396 690 298" />
        <Path d="M552 294 L700 288 L708 436" />
      </G>
    </Svg>
  );
}
