import { C, tr } from "@compostela/core";
import type { ReactNode } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router, usePathname } from "expo-router";
import { usePerfil } from "@/lib/perfil-store";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { F, espaciado } from "@/lib/estilo";

/** Contenedor común: zona segura, scroll, teclado y cabecera de marca. */
export function Pantalla({
  children,
  pie,
  conCabecera = true,
}: {
  children: ReactNode;
  /** Contenido fijo abajo (botones del asistente). */
  pie?: ReactNode;
  conCabecera?: boolean;
}) {
  // El pie queda por encima de la barra de inicio del iPhone.
  const { bottom } = useSafeAreaInsets();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32, width: "100%", maxWidth: 640, alignSelf: "center" }}
          keyboardShouldPersistTaps="handled"
        >
          {conCabecera && <Cabecera />}
          {children}
        </ScrollView>
        {pie && (
          <View
            style={{
              paddingHorizontal: 24,
              paddingTop: 12,
              paddingBottom: 16 + bottom,
              borderTopWidth: 1,
              borderTopColor: C.line,
              backgroundColor: C.bg,
            }}
          >
            {pie}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Avatar con tu foto: lleva a tu perfil desde cualquier pestaña. */
function AvatarPerfil() {
  const { perfil } = usePerfil();
  const ruta = usePathname();
  if (!perfil || ruta === "/perfil" || ruta.startsWith("/bienvenida") || ruta.startsWith("/entrar")) return null;
  return (
    <Pressable
      onPress={() => router.navigate("/perfil")}
      accessibilityRole="button"
      accessibilityLabel={tr("Tu perfil")}
      style={{ position: "absolute", right: 0, top: 0, zIndex: 2, minWidth: 44, minHeight: 44, alignItems: "flex-end", justifyContent: "center" }}
    >
      {perfil.foto ? (
        <Image source={{ uri: perfil.foto }} style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: C.gold }} />
      ) : (
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.sky, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: F.heavy, color: "#fff" }}>{perfil.usuario[0]?.toUpperCase()}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Cabecera() {
  return (
    <View style={{ alignItems: "center", marginBottom: 20 }}>
      <AvatarPerfil />
      <Text style={{ fontFamily: F.heavy, fontSize: 12, letterSpacing: espaciado(2), color: C.sky }}>
        {tr("EL CAMINO SE COMPARTE")}
      </Text>
      <Text style={{ fontFamily: F.display, fontSize: 28, color: C.text, marginTop: 4 }}>
        {tr("Compostela Match")}
      </Text>
    </View>
  );
}
