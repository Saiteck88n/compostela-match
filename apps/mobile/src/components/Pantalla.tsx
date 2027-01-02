import { C, tr } from "@compostela/core";
import { createContext, useContext, useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import { Image, KeyboardAvoidingView, Pressable, ScrollView, Text, View, type ViewStyle } from "react-native";
import { router, usePathname } from "expo-router";
import { useAvisosPestanas } from "@/lib/avisos";
import { usePerfil } from "@/lib/perfil-store";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { F, espaciado } from "@/lib/estilo";
import { Simbolo } from "@/components/Simbolo";

/**
 * Contenido fijo al principio de la pantalla (p. ej. el selector «Personas ·
 * Grupos»). Lo pone la pestaña que envuelve a la pantalla, sin tocar a esta.
 */
export const AntesDelContenido = createContext<ReactNode>(null);

/** Contenedor común: zona segura, scroll, teclado y cabecera de marca. */
export function Pantalla({
  children,
  pie,
  conCabecera = true,
  arribaAlCambiar,
}: {
  children: ReactNode;
  /** Contenido fijo abajo (botones del asistente). */
  pie?: ReactNode;
  conCabecera?: boolean;
  /** Al cambiar este valor (p. ej. el paso del asistente) se vuelve arriba. */
  arribaAlCambiar?: string | number;
}) {
  // El pie queda por encima de la barra de inicio del iPhone.
  const { bottom } = useSafeAreaInsets();
  const antes = useContext(AntesDelContenido);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => scroll.current?.scrollTo({ y: 0, animated: false }), [arribaAlCambiar]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={["top", "left", "right"]}>
      {/* «padding» también en Android: la app va de borde a borde y la ventana ya
          no se encoge sola al abrir el teclado (taparía el campo y el pie). */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
      >
        <ScrollView
          ref={scroll}
          contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32, width: "100%", maxWidth: 640, alignSelf: "center" }}
          keyboardShouldPersistTaps="handled"
        >
          {conCabecera && <Cabecera />}
          {antes}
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

/** Número rojo de cosas pendientes. */
export function Globito({ n, style }: { n: number; style?: ViewStyle }) {
  return (
    <View style={[{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: C.coralFuerte, alignItems: "center", justifyContent: "center" }, style]}>
      <Text style={{ fontFamily: F.heavy, fontSize: 10, lineHeight: 14, color: C.blanco }}>{n > 9 ? "9+" : n}</Text>
    </View>
  );
}

/** Avatar con tu foto: lleva a tu perfil desde cualquier pestaña. */
function AvatarPerfil() {
  const { perfil } = usePerfil();
  const ruta = usePathname();
  const { denuncias } = useAvisosPestanas();
  if (!perfil || ruta === "/perfil" || ruta.startsWith("/bienvenida") || ruta.startsWith("/entrar")) return null;
  return (
    <Pressable
      onPress={() => router.navigate("/perfil")}
      accessibilityRole="button"
      accessibilityLabel={denuncias ? `${tr("Tu perfil")}. ${tr("Denuncias por revisar: {n}", { n: denuncias })}` : tr("Tu perfil")}
      style={{ minWidth: 44, minHeight: 44, alignItems: "flex-end", justifyContent: "center" }}
    >
      {perfil.foto ? (
        <Image source={{ uri: perfil.foto }} style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: C.gold }} />
      ) : (
        <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.marca, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: F.heavy, color: C.enMarca }}>{perfil.usuario[0]?.toUpperCase()}</Text>
        </View>
      )}
      {denuncias ? <Globito n={denuncias} style={{ position: "absolute", top: 0, right: -4 }} /> : null}
    </Pressable>
  );
}

/** Cabecera baja, en una línea: la marca a la izquierda y tu foto a la derecha. */
export function Cabecera() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44, marginBottom: 16 }}>
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
        accessible
        accessibilityRole="header"
        accessibilityLabel="Yagora"
      >
        <Simbolo tam={30} />
        <Text style={{ fontFamily: F.display, fontSize: 20, letterSpacing: espaciado(1), color: C.text }}>YAGORA</Text>
      </View>
      <AvatarPerfil />
    </View>
  );
}
