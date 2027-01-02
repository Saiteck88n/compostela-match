import {
  C,
  hoyISO,
  misEtapas,
  nombreEtapa,
  rutaPorId,
  viajeEnCurso,
  tr,
} from "@compostela/core";
import { Navigation } from "lucide-react-native";
import { useState } from "react";
import { Text, View } from "react-native";
import { confirmarLlegada } from "@/lib/confirmar-llegada";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { ErrorHoy, cambiarEtapaHoy, useEtapaHoy } from "@/lib/hoy-remoto";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import { EmpezarHoy } from "./EmpezarHoy";
import { Boton, Selector, s } from "./ui";

/**
 * Tarjeta «¿Dónde estás hoy?». Las conexiones ven la etapa; el resto, nada
 * con tu nombre: solo cuánta gente hay por etapa. Se borra sola al acabar el día.
 */
export function HoyEstoy() {
  const { perfil, sesion } = usePerfilSeguro();
  const sb = supabase;
  const uid = sesion?.user.id;
  const ruta = rutaPorId(perfil.rutaId);
  const { etapa: hoy, buscando } = useEtapaHoy(uid, ruta.id);
  // En bici cada día junta varias etapas: los pueblos, sin número.
  const desde = perfil.modo === "pie" ? perfil.etapa : undefined;
  const [elegida, setEleccion] = useState<number | null>(null);
  const opciones = misEtapas(ruta.id, perfil.etapa).map((e) => ({ valor: e.orden, etiqueta: nombreEtapa(ruta.id, e.orden, desde) }));
  // Si cambia tu salida o tu ruta, lo elegido antes puede ya no estar.
  const eleccion = opciones.some((o) => o.valor === elegida) ? elegida! : (opciones[0]?.valor ?? 1);
  const [ocupado, setOcupado] = useState(false);

  // El selector sigue a la etapa aunque se cambie desde otra pantalla.
  const [vista, setVista] = useState<number | null>(null);
  if (hoy !== vista) {
    setVista(hoy);
    if (hoy) setEleccion(hoy);
  }

  if (!sb || !uid) return null;

  async function guardar(etapa: number | null) {
    if (!sb || ocupado) return;
    setOcupado(true);
    try {
      await cambiarEtapaHoy(etapa);
    } catch (e) {
      avisar(tr("No se ha guardado"), e instanceof ErrorHoy ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  if (!viajeEnCurso(perfil.fechaInicio, perfil.dias, hoyISO())) {
    return (
      <View style={[s.tarjeta, { gap: 12, marginBottom: 20 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Navigation size={18} color={C.textDim} />
          <Text style={[t.ayuda, { flex: 1 }]}>
            {tr("Cuando estés haciendo el Camino podrás marcar en qué etapa estás y ver qué conexiones caminan cerca de ti.")}
          </Text>
        </View>
        <EmpezarHoy />
      </View>
    );
  }

  return (
    <View style={[s.tarjeta, { gap: 12, marginBottom: 20, borderColor: hoy ? C.gold : C.line }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Navigation size={18} color={C.sky} />
        <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text, flex: 1 }}>{tr("¿Dónde estás hoy?")}</Text>
      </View>
      {hoy ? (
        <Text style={t.cuerpo}>
          {tr("Hoy estás en: {etapa}", { etapa: nombreEtapa(ruta.id, hoy, desde) })}
        </Text>
      ) : (
        <Text style={t.ayuda}>{tr("Márcalo cuando estés caminando y verás qué conexiones están cerca de ti hoy.")}</Text>
      )}
      {perfil.modo === "bici" ? (
        <Text style={t.ayuda}>{tr("En bici, elige la etapa en la que acabas hoy: se sellan también las que pasas por el camino.")}</Text>
      ) : null}
      <Selector titulo={tr("Etapa de hoy")} valor={eleccion} opciones={opciones} onCambio={setEleccion} />
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Boton variante="oro" onPress={() => confirmarLlegada(ruta.id, eleccion, () => void guardar(eleccion))} disabled={ocupado || buscando || hoy === eleccion}>
          {hoy ? tr("Cambiar etapa") : tr("Estoy aquí hoy")}
        </Boton>
        {hoy ? (
          <Boton variante="texto" onPress={() => guardar(null)} disabled={ocupado}>
            {tr("Quitar")}
          </Boton>
        ) : null}
      </View>
      <Text style={[t.ayuda, { fontSize: 12 }]}>
        {tr("Solo tus conexiones ven en qué etapa estás. El resto ve cuánta gente hay por etapa, sin nombres. Se borra al acabar el día. Tu posición exacta nunca sale del dispositivo.")}
      </Text>
    </View>
  );
}
