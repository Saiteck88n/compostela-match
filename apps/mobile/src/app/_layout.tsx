import { Fraunces_400Regular } from "@expo-google-fonts/fraunces/400Regular";
import { Nunito_400Regular } from "@expo-google-fonts/nunito/400Regular";
import { Nunito_700Bold } from "@expo-google-fonts/nunito/700Bold";
import { Nunito_800ExtraBold } from "@expo-google-fonts/nunito/800ExtraBold";
import { C } from "@compostela/core";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PerfilProvider, usePerfil } from "@/lib/perfil-store";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Navegacion() {
  const { cargando } = usePerfil();
  const [fuentes, errorFuentes] = useFonts({
    Fraunces_400Regular,
    Nunito_400Regular,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });
  // Sin fuentes por un error, mejor seguir con las del sistema que bloquearse.
  const listo = !cargando && (fuentes || !!errorFuentes);

  useEffect(() => {
    if (listo) SplashScreen.hideAsync().catch(() => {});
  }, [listo]);

  if (!listo) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="entrar" options={{ gestureEnabled: false }} />
      <Stack.Screen name="bienvenida" options={{ gestureEnabled: false }} />
      <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
      <Stack.Screen name="chat/[id]" />
      <Stack.Screen name="grupo/[id]" />
      <Stack.Screen name="moderacion" />
    </Stack>
  );
}

// En la web, que el navegador y los lectores de pantalla sepan que es español.
if (typeof document !== "undefined") document.documentElement.lang = "es";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PerfilProvider>
        <StatusBar style="dark" />
        <Navegacion />
      </PerfilProvider>
    </SafeAreaProvider>
  );
}
