import {
  C,
  RITMO_KMDIA,
  RUTAS,
  diasEstimados,
  enlacesLocalidad,
  etapasDeRuta,
  rutaPorId,
  type TipoEnlace,
} from "@compostela/core";
import {
  Bed,
  ChevronDown,
  ExternalLink,
  Hotel,
  MapPin,
  Route,
  Utensils,
  type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { HoyEstoy } from "@/components/HoyEstoy";
import { Pantalla } from "@/components/Pantalla";
import { Etiqueta, Fila, ICONO_POI, Selector, s } from "@/components/ui";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";

const ICONO_ENLACE: Record<TipoEnlace, LucideIcon> = {
  albergues: Bed,
  alojamiento: Hotel,
  comer: Utensils,
  mapa: MapPin,
};

/**
 * Dónde dormir y comer: enlaces a búsquedas de Google Maps y Booking para la
 * localidad. Allí el peregrino ve precios y reseñas reales; aquí no mostramos
 * ninguna valoración (ni inventada ni copiada).
 */
function DormirYComer({ localidad }: { localidad: string }) {
  return (
    <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line, borderStyle: "dashed", gap: 8 }}>
      {enlacesLocalidad(localidad).map((e) => {
        const Icon = ICONO_ENLACE[e.tipo];
        return (
          <Pressable
            key={e.tipo}
            onPress={() =>
              Linking.openURL(e.url).catch(() =>
                avisar("No se ha podido abrir el enlace", `Prueba a buscar "${e.etiqueta}" en ${localidad} desde tu navegador.`),
              )
            }
            accessibilityRole="link"
            accessibilityLabel={`${e.etiqueta} en ${localidad}, abre ${e.destino}`}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 10,
              borderRadius: 12,
              backgroundColor: pressed ? C.skySoft : C.cardSoft,
            })}
          >
            <Icon size={16} color={C.sky} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.heavy, fontSize: 13.5, color: C.text }}>{e.etiqueta}</Text>
              <Text style={[t.ayuda, { fontSize: 11.5 }]}>{e.destino}</Text>
            </View>
            <ExternalLink size={14} color={C.textDim} />
          </Pressable>
        );
      })}
      <Text style={[t.ayuda, { fontSize: 11 }]}>
        Se abre fuera de la app. Precios, disponibilidad y reseñas los da cada web.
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
      <HoyEstoy />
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
                  {open && <DormirYComer localidad={e.to} />}
                </View>
              );
            })}
          </View>
        </>
      )}
    </Pantalla>
  );
}
