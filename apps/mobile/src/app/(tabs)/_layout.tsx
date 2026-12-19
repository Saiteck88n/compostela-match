import { C, tr } from "@compostela/core";
import { Redirect, router } from "expo-router";
import { useEffect } from "react";
import { Tabs } from "expo-router/js-tabs";
import { BookOpen, Footprints, MapPin, MessageCircle, Sparkles, Users, type LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { F } from "@/lib/estilo";
import { useAvisos } from "@/lib/avisos";
import { useInvitacionPendiente } from "@/lib/invitacion-pendiente";
import { usePerfil } from "@/lib/perfil-store";

const PESTANAS: { name: string; title: string; icon: LucideIcon }[] = [
  { name: "hoy", get title() { return tr("Hoy"); }, icon: Footprints },
  { name: "ruta", get title() { return tr("Ruta"); }, icon: MapPin },
  { name: "descubre", get title() { return tr("Descubre"); }, icon: Sparkles },
  { name: "chats", get title() { return tr("Chats"); }, icon: MessageCircle },
  { name: "grupos", get title() { return tr("Grupos"); }, icon: Users },
  { name: "guia", get title() { return tr("Guía"); }, icon: BookOpen },
];

const ALTO_PESTANAS = 58;

export default function TabsLayout() {
  const { perfil, modo } = usePerfil();
  const { bottom } = useSafeAreaInsets();
  const avisos = useAvisos(modo === "servidor" && !!perfil);
  const insignia: Record<string, number> = { chats: avisos.chat, grupos: avisos.grupos };
  // Invitación a un grupo abierta antes de entrar: se retoma ahora.
  const conPerfil = !!perfil;
  const { codigo: invitacion } = useInvitacionPendiente();
  useEffect(() => {
    if (conPerfil && modo === "servidor" && invitacion) router.push("/invitacion");
  }, [conPerfil, modo, invitacion]);
  // Sin perfil (borrado, sesión cerrada…) el punto de entrada decide adónde ir.
  if (!perfil) return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Pestaña activa = señal del Camino: amarillo sobre azul.
        tabBarActiveTintColor: C.gold,
        tabBarActiveBackgroundColor: C.sky,
        tabBarInactiveTintColor: C.textDim,
        tabBarLabelStyle: { fontFamily: F.bold, fontSize: 11, lineHeight: 15 },
        // Altura propia (la estándar de 49 corta el texto en el iPhone) más la
        // franja de la barra de inicio, que queda por debajo de las pestañas.
        tabBarStyle: {
          backgroundColor: C.card,
          borderTopColor: C.line,
          height: ALTO_PESTANAS + bottom,
          paddingBottom: bottom,
        },
        tabBarItemStyle: { height: ALTO_PESTANAS },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      {PESTANAS.map(({ name, title, icon: Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, size }) => <Icon color={color} size={size - 4} />,
            tabBarBadge: insignia[name] ? (insignia[name] > 9 ? "9+" : insignia[name]) : undefined,
            tabBarBadgeStyle: { backgroundColor: C.coral, color: "#fff", fontFamily: F.heavy, fontSize: 10 },
          }}
        />
      ))}
    </Tabs>
  );
}
