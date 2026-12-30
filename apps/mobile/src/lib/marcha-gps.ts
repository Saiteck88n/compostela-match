import { tr, type Lectura } from "@compostela/core";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { PermissionsAndroid, Platform } from "react-native";

/**
 * GPS de la etapa en marcha, también con la pantalla apagada. Solo hace falta el
 * permiso «mientras se usa la app»: se arranca al tocar un botón y, mientras
 * mide, el sistema lo enseña (aviso fijo en Android, indicador en iPhone).
 */
const TAREA = "yagora-etapa-en-marcha";

/** Lecturas nuevas, o null si el GPS falla. */
export type OyenteGps = (lecturas: Lectura[] | null) => Promise<void>;
let oyente: OyenteGps | null = null;
export const alLeerGps = (f: OyenteGps) => {
  oyente = f;
};

// Fuera de cualquier pantalla: el sistema puede despertar la app solo para esto.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TAREA, async ({ data, error }) => {
  await oyente?.(
    error
      ? null
      : data.locations.map((p) => ({
          lat: p.coords.latitude,
          lon: p.coords.longitude,
          t: p.timestamp,
          precision: p.coords.accuracy,
        })),
  );
});

/** Desde Android 13, el aviso fijo solo se ve con permiso de notificaciones. */
export async function pedirAvisoFijo(): Promise<boolean> {
  if (Platform.OS !== "android" || Number(Platform.Version) < 33) return true;
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  return r === PermissionsAndroid.RESULTS.GRANTED;
}

export async function arrancarGps(): Promise<void> {
  // Con la ubicación del móvil apagada, Android no falla: simplemente no mide.
  if (!(await Location.hasServicesEnabledAsync())) throw new Error("ubicación apagada");
  if (await Location.hasStartedLocationUpdatesAsync(TAREA)) return;
  await Location.startLocationUpdatesAsync(TAREA, {
    accuracy: Location.Accuracy.High,
    distanceInterval: 10,
    timeInterval: 5000,
    activityType: Location.ActivityType.Fitness,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: tr("Etapa en marcha"),
      notificationBody: tr("Yagora mide tu distancia. Toca para volver a la app."),
      notificationColor: "#1F4A73",
    },
  });
}

export async function pararGps(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(TAREA)) await Location.stopLocationUpdatesAsync(TAREA);
}
