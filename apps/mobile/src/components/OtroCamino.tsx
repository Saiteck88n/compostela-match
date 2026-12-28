import {
  C,
  RUTAS,
  cifrasCamino,
  diasEstimados,
  etapasDeRuta,
  formatFecha,
  kmDesde,
  opcionesSalida,
  rutaPorId,
  tr,
  viajeEnBlanco,
  type CaminoHecho,
  type NuevoViaje,
} from "@compostela/core";
import { Footprints, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { avisar, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { etapaHoyQuitada } from "@/lib/hoy-remoto";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { borrarCamino, misCaminos } from "@/lib/sellos-remoto";
import { supabase } from "@/lib/supabase";
import { AvisoCompostela } from "./AvisoCompostela";
import { CampoDias } from "./campos";
import { FechaSalida } from "./FechaSalida";
import { Boton, OpcionCard, Selector, s } from "./ui";

const primeraEtapa = (rutaId: string) => etapasDeRuta(rutaId)[0]?.orden ?? 1;

/** Al terminar un viaje: elegir ruta, salida y días del siguiente. */
export function PrepararOtroCamino({ alEmpezar }: { alEmpezar: () => void }) {
  const { perfil, empezarViaje } = usePerfilSeguro();
  const [abierto, setAbierto] = useState(false);
  const [viaje, setViaje] = useState<NuevoViaje>(() => viajeEnBlanco(perfil.rutaId, perfil.dias, primeraEtapa(perfil.rutaId)));
  const [aparecer, setAparecer] = useState(perfil.visible);
  const [ocupado, setOcupado] = useState(false);
  const etapas = etapasDeRuta(viaje.rutaId);

  function abrir() {
    setViaje(viajeEnBlanco(perfil.rutaId, perfil.dias, primeraEtapa(perfil.rutaId)));
    setAparecer(perfil.visible);
    setAbierto(true);
  }

  async function empezar() {
    setOcupado(true);
    try {
      const r = await empezarViaje(viaje, aparecer);
      if (!r.ok) return avisar(tr("No se ha guardado"), r.error);
      etapaHoyQuitada();
      setAbierto(false);
      alEmpezar();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View style={[s.tarjeta, { gap: 10, borderColor: C.gold, borderWidth: 2 }]}>
      <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text }}>{tr("¿Vuelves al Camino?")}</Text>
      <Text style={t.ayuda}>
        {tr("Elige la nueva ruta y la fecha. Las etapas que sellaste quedan guardadas en «Tus Caminos».")}
      </Text>
      <Boton variante="oro" icon={Footprints} onPress={abrir}>
        {tr("Preparar otro Camino")}
      </Boton>

      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <View style={s.modalCabecera}>
            <Text style={t.titulo}>{tr("Otro Camino")}</Text>
            <Boton variante="texto" onPress={() => setAbierto(false)}>
              {tr("Cerrar")}
            </Boton>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12, width: "100%", maxWidth: 640, alignSelf: "center" }}>
            <Text style={t.etiqueta}>{tr("TU RUTA")}</Text>
            {RUTAS.map((r) => (
              <OpcionCard
                key={r.id}
                titulo={tr("{nombre} · ~{km} km", { nombre: r.nombre, km: r.km })}
                descripcion={r.descripcion}
                active={viaje.rutaId === r.id}
                onPress={() => setViaje((v) => ({ ...v, rutaId: r.id, etapa: primeraEtapa(r.id) }))}
              />
            ))}
            {etapas.length > 0 && (
              <>
                <Text style={t.etiqueta}>{tr("Dónde empiezas")}</Text>
                <Selector
                  titulo={tr("Dónde empiezas")}
                  valor={viaje.etapa}
                  opciones={opcionesSalida(viaje.rutaId)}
                  onCambio={(etapa) => setViaje((v) => ({ ...v, etapa }))}
                />
                <AvisoCompostela rutaId={viaje.rutaId} etapa={viaje.etapa} modo={perfil.modo} onEmpezarEn={(etapa) => setViaje((v) => ({ ...v, etapa }))} />
              </>
            )}
            <Text style={t.etiqueta}>{tr("CUÁNDO SALES")}</Text>
            <FechaSalida valor={viaje.fechaInicio} onCambio={(fechaInicio) => setViaje((v) => ({ ...v, fechaInicio }))} />
            <Text style={t.etiqueta}>{tr("DÍAS DISPONIBLES")}</Text>
            <CampoDias
              valor={viaje.dias}
              sugerido={diasEstimados(perfil.ritmo, kmDesde(viaje.rutaId, viaje.etapa), perfil.modo)}
              onCambio={(dias) => setViaje((v) => ({ ...v, dias }))}
            />
            {!perfil.visible && (
              <OpcionCard
                titulo={tr("Volver a aparecer en Descubre")}
                descripcion={tr("Tu perfil está oculto. Si no lo activas, nadie nuevo podrá encontrarte.")}
                active={aparecer}
                onPress={() => setAparecer((x) => !x)}
              />
            )}
            <Boton variante="oro" onPress={empezar} disabled={ocupado}>
              {tr("Empezar a prepararlo")}
            </Boton>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

/** Tus viajes anteriores. Solo los ves tú. */
export function TusCaminos({ version }: { version: number }) {
  const [caminos, setCaminos] = useState<CaminoHecho[]>([]);
  useEffect(() => {
    if (!supabase) return;
    let vivo = true;
    misCaminos(supabase).then((cs) => vivo && setCaminos(cs));
    return () => {
      vivo = false;
    };
  }, [version]);
  if (caminos.length === 0) return null;

  function quitar(c: CaminoHecho) {
    confirmar({
      titulo: tr("¿Borrar este Camino?"),
      texto: tr("Se borra de «Tus Caminos» y no se puede recuperar."),
      boton: tr("Borrar"),
      alAceptar: async () => {
        if (supabase && (await borrarCamino(supabase, c.id))) setCaminos((cs) => cs.filter((x) => x.id !== c.id));
        else avisar(tr("No se ha borrado"), tr("Inténtalo de nuevo."));
      },
    });
  }

  return (
    <View style={{ gap: 10, marginTop: 22 }}>
      <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text }}>{tr("Tus Caminos")}</Text>
      {caminos.map((c) => {
        const { selladas, km } = cifrasCamino(c, etapasDeRuta(c.ruta_id));
        const nombre = rutaPorId(c.ruta_id).nombre;
        return (
          <View key={c.id} style={[s.tarjeta, { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }]}>
            <Footprints size={20} color={C.goldDark} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text }}>{nombre}</Text>
              <Text style={t.dim}>
                {c.fecha_inicio ? `${formatFecha(c.fecha_inicio)} ${c.fecha_inicio.slice(0, 4)} · ` : ""}
                {tr("{n} etapas · {km} km", { n: selladas, km })}
              </Text>
            </View>
            <Pressable
              onPress={() => quitar(c)}
              accessibilityRole="button"
              accessibilityLabel={tr("Borrar {nombre} de Tus Caminos", { nombre })}
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <Trash2 size={18} color={C.textDim} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
