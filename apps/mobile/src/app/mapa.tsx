import {
  C,
  formatFecha,
  puebloSalida,
  rutaPorId,
  tr,
  type GrupoDescubrir,
  type Modo,
} from "@compostela/core";
import { Redirect, router } from "expo-router";
import { ChevronLeft, ChevronRight, Users } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MapaRuta } from "@/components/MapaRuta";
import { Pantalla } from "@/components/Pantalla";
import { Boton, s } from "@/components/ui";
import { F, t } from "@/lib/estilo";
import { descubrirGrupos } from "@/lib/grupos-remoto";
import { peregrinosHoyPorEtapa } from "@/lib/hoy-remoto";
import { usePerfil } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";

/**
 * Mapa vivo: tu ruta con cuántos peregrinos hay hoy en cada etapa (agregado,
 * 3 o más) y, debajo, qué grupos salen. No hay nombres de personas: junto a un
 * mapa parecería que se las localiza. A la gente se la encuentra en Descubre.
 */
export default function MapaVivo() {
  const { perfil } = usePerfil();
  if (!perfil) return <Redirect href="/" />;
  return <MapaVivoConPerfil rutaId={perfil.rutaId} etapa={perfil.etapa} modo={perfil.modo} />;
}

function MapaVivoConPerfil({ rutaId, etapa, modo }: { rutaId: string; etapa: number; modo: Modo }) {
  const sb = supabase;
  const ruta = rutaPorId(rutaId);
  const [recuentos, setRecuentos] = useState<Map<number, number>>(new Map());
  const [grupos, setGrupos] = useState<GrupoDescubrir[]>([]);

  useEffect(() => {
    if (!sb) return;
    let vivo = true;
    peregrinosHoyPorEtapa(sb).then((m) => vivo && setRecuentos(m));
    descubrirGrupos(sb)
      .then((gs) => vivo && setGrupos(gs.filter((g) => g.ruta_id === rutaId)))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sb, rutaId]);

  // Solo tu parte del Camino: desde tu salida.
  const mios = [...recuentos].filter(([orden]) => orden >= etapa);
  const total = mios.reduce((a, [, n]) => a + n, 0);

  return (
    <Pantalla>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/ruta"))}
        accessibilityRole="button"
        accessibilityLabel={tr("Volver")}
        style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, alignSelf: "flex-start", marginTop: -8 }}
      >
        <ChevronLeft size={18} color={C.sky} />
        <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.sky }}>{tr("Volver")}</Text>
      </Pressable>

      <Text style={t.etiqueta}>{tr("MAPA VIVO")}</Text>
      <Text style={[t.titulo, { marginBottom: 12 }]}>{ruta.nombre}</Text>

      <MapaRuta rutaId={rutaId} desde={etapa} modo={modo} destacada={etapa - 1} alto={420} recuentos={recuentos} />

      <View style={[s.tarjeta, { marginTop: 16, gap: 12 }]}>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
          <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text, flex: 1 }}>
            {mios.length > 0
              ? tr("Unos {n} peregrinos caminan hoy tu ruta", { n: total >= 50 ? "50+" : total })
              : tr("Hoy aún no hay etapas con gente marcada")}
          </Text>
          {mios.length > 0 && <Text style={[t.dim, { fontSize: 13 }]}>{tr("ubicación aproximada")}</Text>}
        </View>
        <Text style={t.ayuda}>
          {tr("Los números del mapa cuentan a quien ha marcado «Hoy estoy en…» en esa etapa. Solo salen etapas con 3 o más personas, para que nadie pueda ser localizado.")}
        </Text>

        <Text style={t.ayuda}>{tr("El mapa solo enseña números, nunca nombres. A las personas las encuentras en Descubre.")}</Text>
        <Boton variante="suave" icon={Users} onPress={() => router.navigate("/descubre")}>
          {tr("Buscar gente en Descubre")}
        </Boton>
      </View>

      <View style={[s.tarjeta, { marginTop: 16, gap: 12 }]}>
        <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text }}>{tr("Grupos que salen en tu ruta")}</Text>
        {grupos.length === 0 ? (
          <Text style={[t.ayuda, { textAlign: "center", paddingVertical: 8 }]}>
            {tr("No hay grupos abiertos en tu ruta. Puedes crear uno en Grupos.")}
          </Text>
        ) : (
          grupos.slice(0, 20).map((g) => (
            <Pressable
              key={g.id}
              onPress={() => router.navigate("/descubre?ver=grupos")}
              accessibilityRole="button"
              accessibilityLabel={tr("Ver el grupo {nombre}", { nombre: g.nombre })}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                padding: 8,
                borderRadius: 14,
                backgroundColor: pressed ? C.skySoft : "transparent",
              })}
            >
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.skySoft, alignItems: "center", justifyContent: "center" }}>
                <Users size={20} color={C.sky} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text }} numberOfLines={1}>
                  {g.nombre}
                </Text>
                <Text style={t.dim} numberOfLines={1}>
                  {puebloSalida(g.ruta_id, g.etapa_inicio) ? `${tr("Desde {pueblo}", { pueblo: puebloSalida(g.ruta_id, g.etapa_inicio)! })} · ` : ""}
                  {tr("{ocupadas} de {plazas} plazas", { ocupadas: g.ocupadas, plazas: g.plazas })}
                  {g.semana_inicio ? ` · ${tr("semana del {fecha}", { fecha: formatFecha(g.semana_inicio) })}` : ""}
                </Text>
              </View>
              <ChevronRight size={16} color={C.textDim} />
            </Pressable>
          ))
        )}
      </View>
    </Pantalla>
  );
}
