import {
  C,
  RECOMENDACIONES,
  RITMO_KMDIA,
  RUTAS,
  diasEstimados,
  etapasDeRuta,
  rutaPorId,
  type Reco,
  type RecoCategoria,
} from "@compostela/core";
import { Bed, ChevronDown, Route, Star, Utensils, Wine, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Pantalla } from "@/components/Pantalla";
import { Etiqueta, Fila, ICONO_POI, Selector, s } from "@/components/ui";
import { F, t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";

const CATS: { k: RecoCategoria; l: string; i: LucideIcon }[] = [
  { k: "alojamiento", l: "Dormir", i: Bed },
  { k: "restaurantes", l: "Comer", i: Utensils },
  { k: "ocio", l: "Ocio", i: Wine },
];

function RecoItem({ nombre, tipo, precio, rating, Icon }: Reco & { Icon: LucideIcon }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.cardSoft, alignItems: "center", justifyContent: "center" }}>
        <Icon size={16} color={C.textDim} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.heavy, fontSize: 13.5, color: C.text }}>{nombre}</Text>
        <Text style={[t.ayuda, { fontSize: 11.5 }]}>{tipo}</Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 4 }}>
        <Text style={{ fontFamily: F.heavy, fontSize: 11, color: C.goldDark }}>{precio}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Star size={11} color={C.gold} fill={C.gold} />
          <Text style={[t.dim, { fontSize: 11 }]}>{rating}</Text>
        </View>
      </View>
    </View>
  );
}

function StageRecomendaciones({ stageId }: { stageId: number }) {
  const [cat, setCat] = useState<RecoCategoria>("alojamiento");
  const data = RECOMENDACIONES[stageId];
  if (!data) return null;
  const Icon = CATS.find((c) => c.k === cat)!.i;

  return (
    <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line, borderStyle: "dashed" }}>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
        {CATS.map((c) => {
          const active = cat === c.k;
          const CIcon = c.i;
          return (
            <Pressable
              key={c.k}
              onPress={() => setCat(c.k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: active ? C.gold : C.cardSoft }}
            >
              <CIcon size={13} color={active ? C.onGold : C.textDim} />
              <Text style={{ fontFamily: F.heavy, fontSize: 12, color: active ? C.onGold : C.textDim }}>{c.l}</Text>
            </Pressable>
          );
        })}
      </View>
      {data[cat].map((item, idx) => (
        <RecoItem key={idx} {...item} Icon={Icon} />
      ))}
      {/*
        AVISO IMPORTANTE: los precios y valoraciones de los datos de ejemplo son
        inventados y están atribuidos a negocios reales. Este aviso debe seguir
        visible hasta que vengan de una fuente real (fase 3).
      */}
      <Text style={[t.ayuda, { fontSize: 11, marginTop: 10, fontStyle: "italic" }]}>
        Datos de ejemplo. Las valoraciones y precios todavía no son reales.
      </Text>
    </View>
  );
}

export default function RutaTab() {
  const { perfil, actualizar } = usePerfilSeguro();
  const [abierta, setAbierta] = useState<number | null>(null);

  const ruta = rutaPorId(perfil.rutaId);
  const etapas = etapasDeRuta(ruta.id);
  const dias = diasEstimados(perfil.ritmo, ruta.km);
  // Solo mostramos las etapas desde el punto donde arranca el usuario.
  const desdeOrden = etapas.find((e) => e.id === perfil.etapa)?.orden ?? 0;
  const visibles = etapas.filter((e) => e.orden >= desdeOrden);

  return (
    <Pantalla>
      <View style={{ marginBottom: 20 }}>
        <Text style={[t.etiqueta, { marginBottom: 8 }]}>TU RUTA</Text>
        <Selector
          titulo="Tu ruta"
          valor={ruta.id}
          opciones={RUTAS.map((r) => ({ valor: r.id, etiqueta: r.nombre }))}
          onCambio={(nueva) => {
            // Cambiar de ruta invalida la etapa de inicio anterior.
            const primera = etapasDeRuta(nueva)[0];
            actualizar((p) => ({ ...p, rutaId: nueva, etapa: primera ? primera.id : 1 }));
            setAbierta(null);
          }}
        />
        <Text style={[t.ayuda, { fontSize: 13, marginTop: 8 }]}>{ruta.descripcion}</Text>
        <Fila style={{ marginTop: 12 }}>
          <Etiqueta fondo={C.skySoft} color={C.skyDark}>{`~${ruta.km} km`}</Etiqueta>
          <Etiqueta fondo={C.skySoft} color={C.skyDark}>{`≈ ${ruta.etapas} etapas`}</Etiqueta>
          <Etiqueta fondo={C.skySoft} color={C.skyDark}>{`${dias} días a tu ritmo`}</Etiqueta>
          {ruta.cuota !== undefined && (
            <Etiqueta fondo={C.skySoft} color={C.skyDark}>{`${ruta.cuota}% de los peregrinos`}</Etiqueta>
          )}
        </Fila>
      </View>

      {etapas.length === 0 ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 8, borderStyle: "dashed" }]}>
          <Route color={C.sky} />
          <Text style={{ fontFamily: F.heavy, fontSize: 13.5, color: C.text }}>Etapas en preparación</Text>
          <Text style={[t.ayuda, { textAlign: "center" }]}>
            Todavía no hemos cargado las etapas del {ruta.nombre}. Preferimos no mostrarte kilómetros y
            pueblos sin verificar. Empieza en <Text style={{ fontFamily: F.heavy }}>{ruta.desde}</Text>.
          </Text>
        </View>
      ) : (
        <>
          <View style={{ marginBottom: 20 }}>
            <Text style={[t.etiqueta, { marginBottom: 8 }]}>DESDE DÓNDE EMPIEZAS</Text>
            <Selector
              titulo="Desde dónde empiezas"
              valor={perfil.etapa}
              opciones={etapas.map((e) => ({ valor: e.id, etiqueta: e.from }))}
              onCambio={(v) => {
                actualizar((p) => ({ ...p, etapa: v }));
                setAbierta(null);
              }}
            />
          </View>

          <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text, marginBottom: 12 }}>
            {visibles.length === etapas.length
              ? "Etapas destacadas"
              : `Etapas desde ${etapas.find((e) => e.id === perfil.etapa)?.from}`}
          </Text>

          <View style={{ gap: 16 }}>
            {visibles.map((e) => {
              // Marcamos en dorado las etapas que encajan con el ritmo del usuario.
              const encaja = e.km <= RITMO_KMDIA[perfil.ritmo] + 10;
              const open = abierta === e.id;
              return (
                <View key={e.id} style={[s.tarjeta, { borderRadius: 16, borderColor: encaja ? C.gold : C.line }]}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                    <Text style={{ fontFamily: F.display, fontSize: 16, color: C.text, flex: 1 }}>
                      {e.from} → {e.to}
                    </Text>
                    <Text style={{ fontFamily: F.heavy, fontSize: 13, color: encaja ? C.goldDark : C.textDim }}>
                      {e.km} km
                    </Text>
                  </View>
                  <Text style={[t.ayuda, { fontSize: 12, marginTop: 2 }]}>{e.terrain}</Text>
                  <Fila style={{ marginTop: 12 }}>
                    {e.pois.map((poi, idx) => {
                      const Icon = ICONO_POI[poi.i];
                      return (
                        <View key={idx} style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: C.cardSoft }}>
                          <Icon size={11} color={C.textDim} />
                          <Text style={[t.dim, { fontSize: 11 }]}>{poi.n}</Text>
                        </View>
                      );
                    })}
                  </Fila>
                  <Pressable
                    onPress={() => setAbierta(open ? null : e.id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 }}
                  >
                    <Bed size={13} color={C.sky} />
                    <Text style={{ fontFamily: F.heavy, fontSize: 12.5, color: C.sky, flexShrink: 1 }}>
                      Dónde dormir y comer en {e.to}
                    </Text>
                    <ChevronDown size={14} color={C.sky} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
                  </Pressable>
                  {open && <StageRecomendaciones stageId={e.id} />}
                </View>
              );
            })}
          </View>
        </>
      )}
    </Pantalla>
  );
}
