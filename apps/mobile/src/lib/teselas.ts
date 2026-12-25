/**
 * Fondo de mapa por teselas (imágenes): OpenStreetMap o, si se configura, el
 * de `EXPO_PUBLIC_TESELAS`. Lo usan la web (como reserva) y la app nativa.
 */
export const TESELAS = process.env.EXPO_PUBLIC_TESELAS || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
export const ATRIBUCION_TESELAS = process.env.EXPO_PUBLIC_TESELAS_ATRIBUCION || OSM;
