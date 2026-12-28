import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk/700Bold";
import { Anton_400Regular } from "@expo-google-fonts/anton/400Regular";
import { InstrumentSerif_400Regular } from "@expo-google-fonts/instrument-serif/400Regular";
import { C, TEMA } from "@compostela/core";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CortinaBloqueo, PantallaBloqueo } from "@/components/BloqueoApp";
import { OfertaAvisos } from "@/components/OfertaAvisos";
import { useBloqueo } from "@/lib/bloqueo";
import { IdiomaProvider, useIdioma } from "@/lib/idioma";
import { PerfilProvider, usePerfil } from "@/lib/perfil-store";
import { useTiempoReal } from "@/lib/tiempo-real";

SplashScreen.preventAutoHideAsync().catch(() => {});
// Detrás de las pantallas, el mismo fondo (si no, destella al cambiar de una a otra).
SystemUI.setBackgroundColorAsync(C.bg).catch(() => {});

function Navegacion() {
  const { cargando, sesion } = usePerfil();
  useTiempoReal(sesion?.user.id);
  const { idioma, listo: idiomaListo } = useIdioma();
  const bloqueo = useBloqueo();
  const [fuentes, errorFuentes] = useFonts({
    SpaceGrotesk_700Bold,
    Anton_400Regular,
    InstrumentSerif_400Regular,
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  // Sin fuentes por un error, mejor seguir con las del sistema que bloquearse.
  const listo = !cargando && bloqueo.fase !== "cargando" && idiomaListo && (fuentes || !!errorFuentes);

  useEffect(() => {
    if (listo) SplashScreen.hideAsync().catch(() => {});
  }, [listo]);

  if (!listo) return null;
  // Al arrancar bloqueada no se monta nada de la app hasta identificarse. Se pide
  // aunque ahora no haya sesión: puede volver sola al recuperar la cobertura.
  if (bloqueo.sinEstrenar) return <PantallaBloqueo />;

  return (
    <>
      {/* Al cambiar de idioma se vuelve a montar todo con los textos nuevos. */}
      <Stack key={idioma} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="entrar" options={{ gestureEnabled: false }} />
        <Stack.Screen name="bienvenida" options={{ gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="grupo/[id]" />
        <Stack.Screen name="moderacion" />
        <Stack.Screen name="perfil" />
        <Stack.Screen name="mapa" />
        <Stack.Screen name="invitacion" />
      </Stack>
      <CortinaBloqueo />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <IdiomaProvider>
        <PerfilProvider>
          <StatusBar style={TEMA === "oscuro" ? "light" : "dark"} />
          <Navegacion />
          <OfertaAvisos />
        </PerfilProvider>
      </IdiomaProvider>
    </SafeAreaProvider>
  );
}
