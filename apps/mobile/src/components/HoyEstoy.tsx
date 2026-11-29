import {
  C,
  etapasDeRuta,
  hoyISO,
  rutaPorId,
  viajeEnCurso,
  tr,
} from "@compostela/core";
import { Navigation } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { ErrorHoy, marcarEtapaHoy, miEtapaHoy } from "@/lib/hoy-remoto";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import { Boton, Selector, s } from "./ui";

/** Nombre de una etapa por su número: con pueblos si los tenemos cargados. */
export function nombreEtapa(rutaId: string, orden: number): string {
  const e = etapasDeRuta(rutaId).find((x) => x.orden === orden);
  return e ? tr("Etapa {orden}: {from} → {to}", { orden, from: e.from, to: e.to }) : tr("Etapa {n}", { n: orden });
}

/**
 * Tarjeta «¿Dónde estás hoy?». Las conexiones ven la etapa; el resto solo que
 * estás cerca. Se borra sola al acabar el día.
 */
export function HoyEstoy({ recarga = 0 }: { recarga?: number }) {
  const { perfil, sesion } = usePerfilSeguro();
  const sb = supabase;
  const uid = sesion?.user.id;
  const ruta = rutaPorId(perfil.rutaId);
  const [hoy, setHoy] = useState<number | null>(null);
  const [eleccion, setEleccion] = useState(1);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!sb || !uid) return;
    let vivo = true;
    miEtapaHoy(sb)
      .then((e) => {
        if (!vivo) return;
        setHoy(e);
        if (e) setEleccion(e);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sb, uid, recarga]);

  if (!sb || !uid) return null;

  async function guardar(etapa: number | null) {
    if (!sb || ocupado) return;
    setOcupado(true);
    try {
      await marcarEtapaHoy(sb, etapa);
      setHoy(etapa);
    } catch (e) {
      avisar(tr("No se ha guardado"), e instanceof ErrorHoy ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  if (!viajeEnCurso(perfil.fechaInicio, perfil.dias, hoyISO())) {
    return (
      <View style={[s.tarjeta, { gap: 6, marginBottom: 20, flexDirection: "row", alignItems: "center" }]}>
        <Navigation size={18} color={C.textDim} />
        <Text style={[t.ayuda, { flex: 1 }]}>
          {tr("Cuando estés haciendo el Camino podrás marcar en qué etapa estás y ver quién camina cerca de ti.")}
        </Text>
      </View>
    );
  }

  const opciones = Array.from({ length: ruta.etapas }, (_, i) => ({
    valor: i + 1,
    etiqueta: nombreEtapa(ruta.id, i + 1),
  }));

  return (
    <View style={[s.tarjeta, { gap: 12, marginBottom: 20, borderColor: hoy ? C.gold : C.line }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Navigation size={18} color={C.sky} />
        <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text, flex: 1 }}>{tr("¿Dónde estás hoy?")}</Text>
      </View>
      {hoy ? (
        <Text style={t.cuerpo}>
          Hoy estás en la <Text style={{ fontFamily: F.heavy }}>{nombreEtapa(ruta.id, hoy).replace("Etapa", "etapa")}</Text>.
        </Text>
      ) : (
        <Text style={t.ayuda}>{tr("Márcalo cuando estés caminando y verás quién está cerca de ti hoy.")}</Text>
      )}
      <Selector titulo={tr("Etapa de hoy")} valor={eleccion} opciones={opciones} onCambio={setEleccion} />
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Boton variante="oro" onPress={() => guardar(eleccion)} disabled={ocupado || hoy === eleccion}>
          {hoy ? tr("Cambiar etapa") : tr("Estoy aquí hoy")}
        </Boton>
        {hoy ? (
          <Boton variante="texto" onPress={() => guardar(null)} disabled={ocupado}>
            {tr("Quitar")}
          </Boton>
        ) : null}
      </View>
      <Text style={[t.ayuda, { fontSize: 12 }]}>
        Tus conexiones ven en qué etapa estás; el resto solo que estás cerca. Se borra al acabar el día. Tu ubicación
        nunca sale del dispositivo.
      </Text>
    </View>
  );
}
