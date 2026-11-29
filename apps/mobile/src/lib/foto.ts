import { tr } from "@compostela/core";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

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

  try {
    const ctx = ImageManipulator.manipulate(asset.uri);
    // Recorte cuadrado centrado por si el sistema no aplicó el de la edición.
    const { width, height } = asset;
    if (width > 0 && height > 0 && width !== height) {
      const lado = Math.min(width, height);
      ctx.crop({
        originX: Math.round((width - lado) / 2),
        originY: Math.round((height - lado) / 2),
        width: lado,
        height: lado,
      });
    }
    ctx.resize({ width: FOTO_LADO, height: FOTO_LADO });
    const imagen = await ctx.renderAsync();
    const guardada = await imagen.saveAsync({
      format: SaveFormat.JPEG,
      compress: FOTO_CALIDAD,
      base64: true,
    });
    if (!guardada.base64) throw new Error("sin datos");
    return { ok: true, dataUrl: `data:image/jpeg;base64,${guardada.base64}` };
  } catch {
    return { ok: false, cancelada: false, error: tr("No se pudo procesar la imagen.") };
  }
}
