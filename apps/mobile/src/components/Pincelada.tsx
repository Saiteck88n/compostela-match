import { C } from "@compostela/core";
import Svg, { Path } from "react-native-svg";

/** La flecha del Camino, como pintada a brocha. Solo adorno: no se anuncia. */
export function FlechaPintada({ ancho = 46 }: { ancho?: number }) {
  return (
    <Svg width={ancho} height={ancho * 0.75} viewBox="0 0 120 90" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path fill={C.gold} d="M6 50C30 44 62 46 98 42L97 53C66 56 34 55 8 61Z" />
      <Path fill={C.gold} d="M66 12C80 22 98 34 113 46L105 53C90 42 74 31 60 22Z" />
      <Path fill={C.gold} d="M112 43C98 56 84 70 70 82L63 73C77 63 92 50 104 38Z" />
    </Svg>
  );
}
