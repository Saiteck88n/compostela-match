import { Redirect } from "expo-router";

/**
 * yagora.app/Q: la dirección de los QR impresos (llaveros, carteles).
 * Va en mayúsculas para que el QR sea el más pequeño posible (21 × 21).
 * Hoy abre la app; cuando esté en las tiendas, se puede mandar allí sin
 * reimprimir nada. La analítica de Cloudflare cuenta las visitas a /Q sin
 * datos personales.
 */
export default function DesdeQr() {
  return <Redirect href="/" />;
}
