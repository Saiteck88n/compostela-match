import { C, MAX_RECLAMACION, URL_NORMAS, motivoMedida, puedeReclamar, textoMedida, tr, localeApp, type Medida } from "@compostela/core";
import { useFocusEffect } from "expo-router";
import { ShieldAlert, ShieldCheck } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Linking, Text, View } from "react-native";
import { F, t } from "@/lib/estilo";
import { ErrorMedida, medidaEntendida, misMedidas, reclamarMedida } from "@/lib/medidas-remoto";
import { supabase } from "@/lib/supabase";
import { Boton, Campo, s } from "./ui";

/** Si moderación ha ocultado o quitado algo: qué, por qué y cómo reclamar. */
export function AvisoMedidas() {
  const sb = supabase;
  const [medidas, setMedidas] = useState<Medida[]>([]);
  const cargar = useCallback(() => {
    if (sb) misMedidas(sb).then(setMedidas).catch(() => {});
  }, [sb]);
  useFocusEffect(cargar);
  if (!sb || medidas.length === 0) return null;
  return (
    <View style={{ gap: 12, marginBottom: 18 }}>
      {medidas.map((m) => (
        <TarjetaMedida
          key={`${m.id}-${m.estado}`}
          medida={m}
          alReclamar={async (texto) => {
            await reclamarMedida(sb, m.id, texto);
            cargar();
          }}
          alEntender={async () => {
            await medidaEntendida(sb, m.id);
            cargar();
          }}
        />
      ))}
    </View>
  );
}

export function TarjetaMedida({
  medida: m,
  alReclamar,
  alEntender,
}: {
  medida: Medida;
  alReclamar: (texto: string) => Promise<void>;
  alEntender: () => Promise<void>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const { titulo, texto: explicacion } = textoMedida(m);
  const buena = m.estado === "levantada";
  const Icono = buena ? ShieldCheck : ShieldAlert;
  // Se puede cerrar lo que ya está decidido, salvo el perfil oculto: eso sigue pasando.
  const cerrable = buena || (m.estado === "firme" && m.tipo === "fotos" && m.recurso_estado !== "pendiente");

  async function hacer(f: () => Promise<void>) {
    setOcupado(true);
    setError("");
    try {
      await f();
    } catch (e) {
      setError(e instanceof ErrorMedida ? e.message : tr("Algo ha fallado."));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View style={[s.tarjeta, { gap: 10, borderWidth: 2, borderColor: buena ? C.gold : C.coral }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icono size={20} color={buena ? C.goldDark : C.coral} />
        <Text accessibilityRole="header" style={{ flex: 1, fontFamily: F.heavy, fontSize: 16, color: C.text }}>{titulo}</Text>
      </View>
      <Text style={t.cuerpo}>{explicacion}</Text>
      {buena ? null : (
        <Text style={t.cuerpo}>
          <Text style={{ fontFamily: F.bold }}>{tr("Motivo:")}</Text> {motivoMedida(m.motivo)}.{"\n"}
          <Text style={{ fontFamily: F.bold }}>{tr("Desde:")}</Text>{" "}
          {new Date(`${m.desde}T12:00:00`).toLocaleDateString(localeApp(), { day: "numeric", month: "long", year: "numeric" })}
        </Text>
      )}
      {m.respuesta ? (
        <View style={{ backgroundColor: C.cardSoft, borderRadius: 12, padding: 12, gap: 4 }}>
          <Text style={t.etiqueta}>{tr("RESPUESTA DEL EQUIPO")}</Text>
          <Text style={t.cuerpo}>{m.respuesta}</Text>
        </View>
      ) : null}
      {m.recurso_estado === "pendiente" ? (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.bold, fontSize: 14, color: C.text }}>
          {tr("Hemos recibido tu reclamación. Te responderemos aquí.")}
        </Text>
      ) : m.recurso_estado === "rechazado" ? (
        <Text style={t.cuerpo}>{tr("Hemos revisado tu reclamación y mantenemos la decisión.")}</Text>
      ) : null}
      {puedeReclamar(m) && abierto ? (
        <>
          <Campo
            value={texto}
            onChangeText={setTexto}
            multiline
            maxLength={MAX_RECLAMACION}
            placeholder={tr("Cuéntanos por qué crees que es un error")}
            accessibilityLabel={tr("Tu reclamación")}
          />
          <Text style={t.ayuda}>{tr("La leerá una persona del equipo. Solo puedes reclamar una vez cada decisión.")}</Text>
          <Boton variante="oro" disabled={ocupado || !texto.trim()} onPress={() => hacer(() => alReclamar(texto))}>
            {ocupado ? tr("Enviando…") : tr("Enviar reclamación")}
          </Boton>
        </>
      ) : null}
      {error ? <Text style={[t.ayuda, { color: C.coral }]}>{error}</Text> : null}
      {puedeReclamar(m) && !abierto ? <Boton variante="oro" onPress={() => setAbierto(true)}>{tr("No estoy de acuerdo")}</Boton> : null}
      {cerrable ? <Boton variante="suave" disabled={ocupado} onPress={() => hacer(alEntender)}>{tr("Entendido")}</Boton> : null}
      {buena ? null : (
        <>
          <Boton variante="texto" onPress={() => Linking.openURL(URL_NORMAS).catch(() => {})}>{tr("Ver las normas de la comunidad")}</Boton>
          <Text style={t.ayuda}>{tr("También puedes acudir a los tribunales.")}</Text>
        </>
      )}
    </View>
  );
}
