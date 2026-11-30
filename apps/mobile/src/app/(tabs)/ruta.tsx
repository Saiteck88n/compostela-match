import {
  C,
  RITMO_KMDIA,
  RUTAS,
  diasEstimados,
  enlacesLocalidad,
  formatNum,
  kmEnDias,
  puntosDeRuta,
  etapasDeRuta,
  rutaPorId,
  type TipoEnlace,
  tr,
  idiomaApp,
  lugaresDeEtapa,
} from "@compostela/core";
import {
  Bed,
  ChevronDown,
  ExternalLink,
  Hotel,
  MapPin,
  Route,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react-native";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { HoyEstoy } from "@/components/HoyEstoy";
import { Pantalla } from "@/components/Pantalla";
import { MapaRuta } from "@/components/MapaRuta";
import { Etiqueta, Fila, Selector, s } from "@/components/ui";
import { ErrorHoy, marcarEtapaHoy, peregrinosHoyPorEtapa } from "@/lib/hoy-remoto";
import { supabase } from "@/lib/supabase";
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
                avisar(tr("No se ha podido abrir el enlace"), tr("Prueba a buscar \"{etiqueta}\" en {localidad} desde tu navegador.", { etiqueta: e.etiqueta, localidad })),
              )
            }
            accessibilityRole="link"
            accessibilityLabel={tr("{etiqueta} en {localidad}, abre {destino}", { etiqueta: e.etiqueta, localidad, destino: e.destino })}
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
        {tr("Se abre fuera de la app. Precios, disponibilidad y reseñas los da cada web.")}
      </Text>
    </View>
  );
}

export default function RutaTab() {
  const { perfil, actualizar } = usePerfilSeguro();
  const [abierta, setAbierta] = useState<number | null>(null);
  /** Sube al marcar la etapa desde el mapa, para que la tarjeta de hoy se actualice. */
  const [recargaHoy, setRecargaHoy] = useState(0);

  const ruta = rutaPorId(perfil.rutaId);
  const etapas = etapasDeRuta(ruta.id);
  const dias = diasEstimados(perfil.ritmo, ruta.km);
  // Solo mostramos las etapas desde el punto donde arranca el usuario.
  const desdeOrden = etapas.find((e) => e.orden === perfil.etapa)?.orden ?? 0;
  const visibles = etapas.filter((e) => e.orden >= desdeOrden);
  const puntos = puntosDeRuta(ruta.id);
  const sb = supabase;
  /** Peregrinos que han marcado hoy cada etapa de tu ruta (agregado, 3 o más). */
  const [enEtapa, setEnEtapa] = useState<Map<number, number>>(new Map());
  useEffect(() => {
    if (!sb) return;
    let vivo = true;
    peregrinosHoyPorEtapa(sb).then((m) => vivo && setEnEtapa(m));
    return () => {
      vivo = false;
    };
  }, [sb, ruta.id, recargaHoy]);
  const textoEnEtapa = (n: number) =>
    n >= 50 ? tr("Más de 50 peregrinos hoy") : n >= 5 ? tr("Unos {n} peregrinos hoy", { n }) : tr("{n} peregrinos hoy", { n });

  /** Desde el mapa: «Hoy estoy en la etapa N» con la etapa más cercana a ti. */
  async function sugerirEtapa(orden: number) {
    if (!sb) return;
    try {
      await marcarEtapaHoy(sb, orden);
      setRecargaHoy((n) => n + 1);
      avisar(tr("Etapa marcada"), tr("Hoy estás en la etapa {orden}. Tus conexiones lo verán y quien esté cerca te encontrará.", { orden }));
    } catch (e) {
      avisar(tr("No se ha marcado"), e instanceof ErrorHoy ? e.message : tr("Inténtalo de nuevo."));
    }
  }

  return (
    <Pantalla>
      <HoyEstoy recarga={recargaHoy} />
      <View style={{ marginBottom: 20 }}>
        <Text style={[t.etiqueta, { marginBottom: 8 }]}>{tr("TU RUTA")}</Text>
        <Selector
          titulo={tr("Tu ruta")}
          valor={ruta.id}
          opciones={RUTAS.map((r) => ({ valor: r.id, etiqueta: r.nombre }))}
          onCambio={(nueva) => {
            // Cambiar de ruta invalida la etapa de inicio anterior.
            const primera = etapasDeRuta(nueva)[0];
            actualizar((p) => ({ ...p, rutaId: nueva, etapa: primera ? primera.orden : 1 }));
            setAbierta(null);
          }}
        />
        <Text style={[t.ayuda, { fontSize: 13, marginTop: 8 }]}>{ruta.descripcion}</Text>
        <Fila style={{ marginTop: 12 }}>
          <Etiqueta fondo={C.skySoft} color={C.skyDark}>{tr("~{km0} km", { km0: formatNum(ruta.km, 0) })}</Etiqueta>
          <Etiqueta fondo={C.skySoft} color={C.skyDark}>{tr("{n} etapas", { n: ruta.etapas })}</Etiqueta>
          <Etiqueta fondo={C.skySoft} color={C.skyDark}>{tr("{dias} días a tu ritmo", { dias })}</Etiqueta>
          {ruta.cuota !== undefined && (
            <Etiqueta fondo={C.skySoft} color={C.skyDark}>{tr("{cuota} % de los peregrinos", { cuota: formatNum(ruta.cuota) })}</Etiqueta>
          )}
        </Fila>
        {perfil.dias < dias && (
          <Text style={[t.ayuda, { fontSize: 13, marginTop: 10, color: C.goldDark }]}>
            {tr("Con {dias} días cubres unos {dias0} km a tu ritmo: elige abajo desde dónde empezar.", { dias: perfil.dias, dias0: formatNum(kmEnDias(perfil.ritmo, perfil.dias), 0) })}
          </Text>
        )}
      </View>

      {puntos.length > 1 && (
        <View style={{ marginBottom: 20 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <Text style={t.etiqueta}>{tr("EL RECORRIDO")}</Text>
            <Pressable
              onPress={() => router.push("/mapa")}
              accessibilityRole="button"
              style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, paddingHorizontal: 4 }}
            >
              <Users size={14} color={C.sky} />
              <Text style={{ fontFamily: F.heavy, fontSize: 13, color: C.sky }}>{tr("Mapa vivo")}</Text>
            </Pressable>
          </View>
          <MapaRuta key={ruta.id} rutaId={ruta.id} destacada={perfil.etapa - 1} onSugerirEtapa={sb ? sugerirEtapa : undefined} />
        </View>
      )}

      {etapas.length === 0 ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 8, borderStyle: "dashed" }]}>
          <Route color={C.sky} />
          <Text style={{ fontFamily: F.heavy, fontSize: 13.5, color: C.text }}>{tr("Etapas en preparación")}</Text>
          <Text style={[t.ayuda, { textAlign: "center" }]}>
            {tr("Todavía no hemos cargado las etapas del {ruta}. Preferimos no mostrarte kilómetros y pueblos sin verificar. Empieza en {desde}.", { ruta: ruta.nombre, desde: ruta.desde })}
          </Text>
        </View>
      ) : (
        <>
          <View style={{ marginBottom: 20 }}>
            <Text style={[t.etiqueta, { marginBottom: 8 }]}>{tr("DESDE DÓNDE EMPIEZAS")}</Text>
            <Selector
              titulo={tr("Desde dónde empiezas")}
              valor={perfil.etapa}
              opciones={etapas.map((e) => ({ valor: e.orden, etiqueta: `${e.orden}. ${e.from}` }))}
              onCambio={(v) => {
                actualizar((p) => ({ ...p, etapa: v }));
                setAbierta(null);
              }}
            />
          </View>

          <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text, marginBottom: 4 }}>
            {visibles.length === etapas.length
              ? tr("Las {length} etapas", { length: etapas.length })
              : tr("Tus {length} etapas desde {from}", { length: visibles.length, from: visibles[0]?.from })}
          </Text>
          {enEtapa.size > 0 && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
              <Users size={14} color={C.sky} />
              <Text style={[t.ayuda, { flex: 1 }]}>
                {tr("Hoy hay peregrinos caminando en {n} etapas de tu ruta (solo contamos etapas con 3 o más).", { n: enEtapa.size })}
              </Text>
            </View>
          )}
          <Text style={[t.ayuda, { marginBottom: 14 }]}>
            {tr("{km0} km · en dorado, las que encajan con tu ritmo (~{ritmo} km/día)", { km0: Math.round(visibles.reduce((a, e) => a + e.km, 0)), ritmo: RITMO_KMDIA[perfil.ritmo] })}
          </Text>

          <View>
            {visibles.map((e, idx) => {
              // Dorado: etapas que encajan con el ritmo del usuario.
              const encaja = e.km <= RITMO_KMDIA[perfil.ritmo] + 6;
              const open = abierta === e.orden;
              const ultima = idx === visibles.length - 1;
              return (
                <View key={e.orden} style={{ flexDirection: "row", gap: 12 }}>
                  {/* Línea del Camino con el número de etapa, como en una guía */}
                  <View style={{ alignItems: "center", width: 34 }}>
                    <View
                      accessibilityLabel={encaja ? tr("Etapa {n}, encaja con tu ritmo", { n: e.orden }) : tr("Etapa {n}", { n: e.orden })}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: encaja ? C.gold : C.card,
                        borderWidth: 2,
                        borderColor: encaja ? C.gold : C.sky,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontFamily: F.heavy, fontSize: 12, color: encaja ? C.onGold : C.sky }}>{e.orden}</Text>
                    </View>
                    {!ultima && <View style={{ flex: 1, width: 3, backgroundColor: C.skySoft, marginVertical: 2 }} />}
                  </View>
                  <View style={[s.tarjeta, { flex: 1, borderRadius: 16, marginBottom: 12, paddingVertical: 12 }]}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                      <Text style={{ fontFamily: F.display, fontSize: 15.5, color: C.text, flex: 1 }}>
                        {e.from} → {e.to}
                      </Text>
                      <Text style={{ fontFamily: F.heavy, fontSize: 13, color: encaja ? C.goldDark : C.textDim }}>
                        {formatNum(e.km)} km
                      </Text>
                    </View>
                    {enEtapa.has(e.orden) && (
                      <View style={{ flexDirection: "row", marginTop: 6 }}>
                        <Etiqueta fondo={C.skySoft} color={C.skyDark}>
                          {textoEnEtapa(enEtapa.get(e.orden) ?? 0)}
                        </Etiqueta>
                      </View>
                    )}
                    {lugaresDeEtapa(ruta.id, e).length > 0 ? (
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                        {lugaresDeEtapa(ruta.id, e).map((l) => (
                          <Etiqueta key={l.id} fondo={C.goldSoft} color={C.goldDark}>
                            {tr("Qué ver: {lugar}", { lugar: l.nombre })}
                          </Etiqueta>
                        ))}
                      </View>
                    ) : null}
                    {e.terrain && idiomaApp() === "es" ? <Text style={[t.ayuda, { fontSize: 12, marginTop: 2 }]}>{e.terrain}</Text> : null}
                    <Pressable
                      onPress={() => setAbierta(open ? null : e.orden)}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, minHeight: 44 }}
                    >
                      <Bed size={13} color={C.sky} />
                      <Text style={{ fontFamily: F.heavy, fontSize: 12.5, color: C.sky, flexShrink: 1 }}>
                        {tr("Dónde dormir y comer en {to}", { to: e.to })}
                      </Text>
                      <ChevronDown size={14} color={C.sky} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
                    </Pressable>
                    {open && <DormirYComer localidad={e.to} />}
                  </View>
                </View>
              );
            })}
          </View>
          <Text style={[t.ayuda, { fontSize: 11, marginTop: 4 }]}>
            {tr("Etapas y kilómetros de referencia según Gronze y otras guías; cambian algo según la variante.")}
          </Text>
        </>
      )}
    </Pantalla>
  );
}
