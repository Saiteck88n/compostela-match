import * as Location from "expo-location";

const enGrados = (p: Location.LocationObject) => ({ lat: p.coords.latitude, lon: p.coords.longitude });

/** La última posición conocida si es reciente; si no, una nueva (15 s como mucho). */
export async function posicionActual(): Promise<{ lat: number; lon: number }> {
  const ultima = await Location.getLastKnownPositionAsync({ maxAge: 30000 });
  if (ultima) return enGrados(ultima);
  let reloj: ReturnType<typeof setTimeout> | undefined;
  try {
    return enGrados(await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, falla) => {
        reloj = setTimeout(() => falla(new Error("sin posición")), 15000);
      }),
    ]));
  } finally {
    clearTimeout(reloj);
  }
}
