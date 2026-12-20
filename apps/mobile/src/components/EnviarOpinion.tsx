import { C, tr } from "@compostela/core";
import { MessageSquareHeart } from "lucide-react-native";
import { useState } from "react";
import { Modal, Text, View } from "react-native";
import { avisar } from "@/lib/dialogos";
import { t } from "@/lib/estilo";
import { supabase } from "@/lib/supabase";
import { Boton, Campo, Fila, s } from "./ui";

const MAX = 1000;

/** «Envíanos tu opinión»: llega al equipo; nadie más la ve. */
export function EnviarOpinion() {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  if (!supabase) return null;

  async function enviar() {
    const limpio = texto.trim();
    if (!limpio || enviando || !supabase) return;
    setEnviando(true);
    const { error } = await supabase.rpc("enviar_opinion", { p_texto: limpio.slice(0, MAX) });
    setEnviando(false);
    if (error) {
      avisar(tr("No se ha podido enviar"), error.code === "P0001" ? tr("Has enviado muchas opiniones hoy. Vuelve mañana.") : tr("Inténtalo de nuevo."));
      return;
    }
    setTexto("");
    setAbierto(false);
    avisar(tr("¡Gracias!"), tr("Leemos todas las opiniones. Nos ayudas a mejorar Yagora."));
  }

  return (
    <>
      <Boton variante="suave" icon={MessageSquareHeart} onPress={() => setAbierto(true)}>
        {tr("Envíanos tu opinión")}
      </Boton>
      <Modal visible={abierto} transparent animationType="fade" onRequestClose={() => setAbierto(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0, 20, 70, 0.55)", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <View style={[s.tarjeta, { width: "100%", maxWidth: 420, gap: 10, padding: 20 }]}>
            <Text style={t.titulo}>{tr("Tu opinión")}</Text>
            <Text style={t.ayuda}>{tr("¿Qué te gusta, qué falta o qué no funciona? Solo lo lee el equipo de Yagora.")}</Text>
            <Campo
              value={texto}
              onChangeText={(v) => setTexto(v.slice(0, MAX))}
              multiline
              accessibilityLabel={tr("Tu opinión")}
              style={{ minHeight: 110 }}
            />
            <Text style={[t.ayuda, { textAlign: "right", color: C.textDim }]}>{`${texto.length}/${MAX}`}</Text>
            <Fila>
              <Boton variante="oro" onPress={enviar} disabled={!texto.trim() || enviando}>
                {enviando ? tr("Enviando…") : tr("Enviar")}
              </Boton>
              <Boton variante="texto" onPress={() => setAbierto(false)}>
                {tr("Cancelar")}
              </Boton>
            </Fila>
          </View>
        </View>
      </Modal>
    </>
  );
}
