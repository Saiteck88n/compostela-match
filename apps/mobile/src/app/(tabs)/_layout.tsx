import { C } from "@compostela/core";
import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { MapPin, Sparkles, UserRound, Users, type LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { F } from "@/lib/estilo";
import { useAvisos } from "@/lib/avisos";
import { usePerfil } from "@/lib/perfil-store";

const PESTANAS: { name: string; title: string; icon: LucideIcon }[] = [
  { name: "perfil", title: "Perfil", icon: UserRound },
  { name: "ruta", title: "Ruta", icon: MapPin },
  { name: "descubre", title: "Descubre", icon: Sparkles },
  { name: "grupos", title: "Grupos", icon: Users },
];

const ALTO_PESTANAS = 58;

export default function TabsLayout() {
  const { perfil, modo } = usePerfil();
  const { bottom } = useSafeAreaInsets();
  const avisos = useAvisos(modo === "servidor" && !!perfil);
  const insignia: Record<string, number> = { descubre: avisos.chat, grupos: avisos.grupos };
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
        tabBarLabelStyle: { fontFamily: F.bold, fontSize: 11, lineHeight: 15, marginBottom: 2 },
        // Altura propia (la estándar de 49 corta el texto en el iPhone) más la
        // franja de la barra de inicio, que queda por debajo de las pestañas.
        tabBarStyle: {
          backgroundColor: C.card,
          borderTopColor: C.line,
          height: ALTO_PESTANAS + bottom,
          paddingBottom: bottom,
        },
        tabBarItemStyle: { height: ALTO_PESTANAS, paddingTop: 6, paddingBottom: 4 },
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
