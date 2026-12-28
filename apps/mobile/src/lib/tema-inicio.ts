import { Platform } from "react-native";
import { esOscuro } from "./tema";

// Lo lee `temaDesde` en el núcleo al cargarse.
const oscuro = esOscuro();
(globalThis as { __YAGORA_OSCURO__?: boolean }).__YAGORA_OSCURO__ = oscuro;

if (Platform.OS === "web") {
  // Barra del navegador, fondo y campos del sistema (fecha) a juego.
  const raiz = document.documentElement;
  raiz.style.colorScheme = oscuro ? "dark" : "light";
  const fondo = oscuro ? "#141310" : "#EDE9E1";
  raiz.style.backgroundColor = fondo;
  document.body.style.backgroundColor = fondo;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", fondo);
}
