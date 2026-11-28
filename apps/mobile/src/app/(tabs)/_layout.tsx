import { C } from "@compostela/core";
import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { MapPin, Sparkles, UserRound, Users, type LucideIcon } from "lucide-react-native";
import { F } from "@/lib/estilo";
import { usePerfil } from "@/lib/perfil-store";

const PESTANAS: { name: string; title: string; icon: LucideIcon }[] = [
  { name: "perfil", title: "Perfil", icon: UserRound },
  { name: "ruta", title: "Ruta", icon: MapPin },
  { name: "descubre", title: "Descubre", icon: Sparkles },
  { name: "grupos", title: "Grupos", icon: Users },
];

export default function TabsLayout() {
  const { perfil } = usePerfil();
  // Si se borra el perfil desde una pestaña, volvemos a la bienvenida.
  if (!perfil) return <Redirect href="/bienvenida" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Pestaña activa = señal del Camino: amarillo sobre azul.
        tabBarActiveTintColor: C.gold,
        tabBarActiveBackgroundColor: C.sky,
        tabBarInactiveTintColor: C.textDim,
        tabBarLabelStyle: { fontFamily: F.bold, fontSize: 11 },
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line },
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
          }}
        />
      ))}
    </Tabs>
  );
}
