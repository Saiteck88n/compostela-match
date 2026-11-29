import { tr } from "@compostela/core";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

const FOTO_LADO = 512;
const FOTO_CALIDAD = 0.82;

export type ResultadoFoto =
  | { ok: true; dataUrl: string }
  | { ok: false; cancelada: true }
  | { ok: false; cancelada: false; error: string };

/**
 * Pide una foto (galería o cámara), la recorta cuadrada y la reduce a 512 px.
 *
 * Privacidad: no pedimos EXIF y la imagen se vuelve a codificar desde cero, así
 * que la foto final no lleva metadatos (ni GPS, ni modelo del móvil, ni fecha).
 */
export async function elegirFoto(origen: "galeria" | "camara"): Promise<ResultadoFoto> {
  const permiso =
    origen === "camara"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permiso.granted) {
    return {
      ok: false,
      cancelada: false,
      error:
        origen === "camara"
          ? tr("Sin permiso para usar la cámara. Puedes darlo en los ajustes del móvil.")
          : tr("Sin permiso para ver tus fotos. Puedes darlo en los ajustes del móvil."),
    };
  }

  const opciones: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
    exif: false,
  };
  const res =
    origen === "camara"
      ? await ImagePicker.launchCameraAsync(opciones)
      : await ImagePicker.launchImageLibraryAsync(opciones);

  const asset = res.canceled ? undefined : res.assets[0];
  if (!asset) return { ok: false, cancelada: true };

  // Algunos móviles guardan las fotos en HEIF/HEIC, que el navegador (Chrome)
  // no sabe abrir: lo decimos claro en vez de un error genérico.
  const tipo = (asset.mimeType ?? asset.fileName ?? "").toLowerCase();
  if (Platform.OS === "web" && /heic|heif/.test(tipo)) {
    return {
      ok: false,
      cancelada: false,
      error: tr("Esa foto está en formato HEIC/HEIF y el navegador no puede abrirla. Elige otra, haz una captura de pantalla de ella o cambia la cámara a «JPEG / más compatible»."),
    };
  }

  try {
    const ctx = ImageManipulator.manipulate(asset.uri);
    const { width, height } = asset;
    if (width > 0 && height > 0) {
      // Primero se reduce y luego se recorta: así nunca se crea una imagen
      // enorme en memoria. Safari en el iPhone no puede con lienzos de más de
      // ~16,7 megapíxeles y las fotos de los iPhone recientes tienen 24.
      const escala = Math.min(1, FOTO_LADO / Math.min(width, height));
      const ancho = Math.max(FOTO_LADO, Math.round(width * escala));
      const alto = Math.max(FOTO_LADO, Math.round(height * escala));
      ctx.resize({ width: ancho, height: alto });
      // Recorte cuadrado centrado por si el sistema no aplicó el de la edición.
      ctx.crop({
        originX: Math.round((ancho - FOTO_LADO) / 2),
        originY: Math.round((alto - FOTO_LADO) / 2),
        width: FOTO_LADO,
        height: FOTO_LADO,
      });
    } else {
      ctx.resize({ width: FOTO_LADO, height: FOTO_LADO });
    }
    const imagen = await ctx.renderAsync();
    const guardada = await imagen.saveAsync({
      format: SaveFormat.JPEG,
      compress: FOTO_CALIDAD,
      base64: true,
    });
    if (!guardada.base64) throw new Error("sin datos");
    return { ok: true, dataUrl: `data:image/jpeg;base64,${guardada.base64}` };
  } catch {
    return {
      ok: false,
      cancelada: false,
      error: tr("No se pudo procesar la imagen. Prueba con otra foto o con una captura de pantalla de ella."),
    };
  }
}
