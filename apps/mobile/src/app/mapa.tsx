import {
  C,
  RITMO_LABEL,
  formatFecha,
  rutaPorId,
  tr,
  type GrupoDescubrir,
  type TarjetaDescubrir,
} from "@compostela/core";
import { Redirect, router } from "expo-router";
import { ChevronLeft, ChevronRight, Users } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MapaRuta } from "@/components/MapaRuta";
import { Pantalla } from "@/components/Pantalla";
import { Chip, Fila, s } from "@/components/ui";
import { cargarDescubrir } from "@/lib/descubrir-remoto";
import { F, t } from "@/lib/estilo";
import { descubrirGrupos } from "@/lib/grupos-remoto";
import { peregrinosHoyPorEtapa } from "@/lib/hoy-remoto";
import { usePerfil } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";

type Filtro = "cerca" | "idioma" | "grupos";

/**
 * Mapa vivo: tu ruta con cuántos peregrinos hay hoy en cada etapa (agregado,
 * 3 o más) y, debajo, quién está cerca de ti y qué grupos salen. Nunca se
 * muestra dónde está una persona concreta.
 */
export default function MapaVivo() {
  const { perfil } = usePerfil();
  if (!perfil) return <Redirect href="/" />;
  return <MapaVivoConPerfil rutaId={perfil.rutaId} etapa={perfil.etapa} />;
}

function MapaVivoConPerfil({ rutaId, etapa }: { rutaId: string; etapa: number }) {
  const sb = supabase;
  const ruta = rutaPorId(rutaId);
  const [recuentos, setRecuentos] = useState<Map<number, number>>(new Map());
  const [gente, setGente] = useState<TarjetaDescubrir[]>([]);
  const [grupos, setGrupos] = useState<GrupoDescubrir[]>([]);
  const [filtro, setFiltro] = useState<Filtro>("cerca");

  useEffect(() => {
    if (!sb) return;
    let vivo = true;
    peregrinosHoyPorEtapa(sb).then((m) => vivo && setRecuentos(m));
    cargarDescubrir(sb)
      .then((ts) => vivo && setGente(ts.filter((x) => x.ruta_id === rutaId)))
      .catch(() => {});
    descubrirGrupos(sb)
      .then((gs) => vivo && setGrupos(gs.filter((g) => g.ruta_id === rutaId)))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sb, rutaId]);

  const total = [...recuentos.values()].reduce((a, n) => a + n, 0);
  const cerca = gente.filter((p) => p.cerca_hoy);
  const conIdioma = gente.filter((p) => p.idiomas_comunes.length > 0);
  const lista = filtro === "cerca" ? cerca : filtro === "idioma" ? conIdioma : [];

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

      <MapaRuta rutaId={rutaId} destacada={etapa - 1} alto={420} recuentos={recuentos} />

      <View style={[s.tarjeta, { marginTop: 16, gap: 12 }]}>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
          <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text, flex: 1 }}>
            {recuentos.size > 0
              ? tr("Unos {n} peregrinos caminan hoy tu ruta", { n: total >= 50 ? "50+" : total })
              : tr("Hoy aún no hay etapas con gente marcada")}
          </Text>
          {recuentos.size > 0 && <Text style={[t.dim, { fontSize: 13 }]}>{tr("ubicación aproximada")}</Text>}
        </View>
        <Text style={t.ayuda}>
          {tr("Los números del mapa cuentan a quien ha marcado «Hoy estoy en…» en esa etapa. Solo salen etapas con 3 o más personas, para que nadie pueda ser localizado.")}
        </Text>

        <Fila>
          <Chip active={filtro === "cerca"} onPress={() => setFiltro("cerca")}>
            {tr("Cerca de ti ({n})", { n: cerca.length })}
          </Chip>
          <Chip active={filtro === "idioma"} onPress={() => setFiltro("idioma")}>
            {tr("Hablan tu idioma ({n})", { n: conIdioma.length })}
          </Chip>
          <Chip active={filtro === "grupos"} onPress={() => setFiltro("grupos")}>
            {tr("Grupos ({n})", { n: grupos.length })}
          </Chip>
        </Fila>

        {filtro !== "grupos" ? (
          lista.length === 0 ? (
            <Text style={[t.ayuda, { textAlign: "center", paddingVertical: 8 }]}>
              {filtro === "cerca"
                ? tr("Nadie cerca hoy todavía. Marca tu etapa en Hoy para encontraros.")
                : tr("Nadie más en tu ruta habla tus idiomas por ahora.")}
            </Text>
          ) : (
            lista.slice(0, 20).map((p) => (
              <Pressable
                key={p.id}
                onPress={() => router.navigate("/descubre")}
                accessibilityRole="button"
                accessibilityLabel={tr("Ver a {usuario} en Descubre", { usuario: p.usuario })}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 8,
                  borderRadius: 14,
                  backgroundColor: pressed ? C.skySoft : "transparent",
                })}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: p.es_bot ? C.goldDark : C.coral,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontFamily: F.display, color: C.blanco, fontSize: 17 }}>{p.usuario[0]?.toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text }} numberOfLines={1}>
                    {p.usuario}
                    {p.es_bot ? ` · ${tr("Bot")}` : ""}
                  </Text>
                  <Text style={t.dim} numberOfLines={1}>
                    {p.cerca_hoy ? tr("Cerca de ti hoy") : tr("{tramo} años", { tramo: p.edad_tramo })} ·{" "}
                    {p.modo === "pie" ? tr("a pie") : tr("en bici")} · {RITMO_LABEL[p.ritmo].toLowerCase()}
                  </Text>
                </View>
                <ChevronRight size={16} color={C.textDim} />
              </Pressable>
            ))
          )
        ) : grupos.length === 0 ? (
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
