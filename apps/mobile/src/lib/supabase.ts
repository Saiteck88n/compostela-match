import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";
import { AlmacenSeguro } from "./almacen-seguro";

/**
 * Cliente de Supabase del móvil.
 *
 * La URL y la clave publicable son públicas por diseño (van dentro de la
 * app): lo que protege los datos son las políticas RLS de la base de datos.
 * Nunca se pone aquí la clave `service_role` / secreta.
 *
 * Sin estas variables la app funciona en "modo local" (sin cuentas), como en
 * la fase 1: útil para desarrollo y para el CI.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const clave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase: SupabaseClient | null =
  url && clave
    ? createClient(url, clave, {
        auth: {
          // En web, el navegador; en el móvil, el almacén cifrado.
          storage: Platform.OS === "web" ? undefined : new AlmacenSeguro(),
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
        // Al ocultar la app o salir, no dejar la conexión abierta casi un minuto.
        realtime: { disconnectOnEmptyChannelsAfterMs: 5000 },
      })
    : null;

export const hayServidor = supabase !== null;

/** Dirección pública de Supabase (para completar rutas relativas). */
export const urlServidor = url ?? "";

// Refrescar el token solo con la app en primer plano (recomendación de
// Supabase para React Native: evita peticiones en segundo plano).
if (supabase && Platform.OS !== "web") {
  AppState.addEventListener("change", (estado) => {
    if (estado === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
