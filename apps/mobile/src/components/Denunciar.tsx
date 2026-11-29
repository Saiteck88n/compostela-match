import {
  C,
  MAX_DETALLE_DENUNCIA,
  MOTIVOS_DENUNCIA,
  type MotivoDenuncia,
  tr,
} from "@compostela/core";
import { useState } from "react";
import { Modal, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { t } from "@/lib/estilo";
import { Boton, Campo, OpcionCard, s } from "./ui";

/**
 * Hoja para denunciar a alguien: motivo obligatorio y detalle opcional. Al
 * denunciar también se bloquea (opción marcada por defecto): quien denuncia
 * no debería tener que seguir viendo a esa persona.
 */
export function Denunciar({
  usuario,
  visible,
  onCerrar,
  onEnviar,
}: {
  usuario: string;
  visible: boolean;
  onCerrar: () => void;
  onEnviar: (motivo: MotivoDenuncia, detalle: string, tambienBloquear: boolean) => Promise<string | null>;
}) {
  const [motivo, setMotivo] = useState<MotivoDenuncia | null>(null);
  const [detalle, setDetalle] = useState("");
  const [bloquear, setBloquear] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function enviar() {
    if (!motivo) return;
    setEnviando(true);
    setError("");
    const e = await onEnviar(motivo, detalle, bloquear);
    setEnviando(false);
    if (e) setError(e);
    else {
      setMotivo(null);
      setDetalle("");
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={s.modalCabecera}>
          <Text style={t.titulo}>{tr("Denunciar a {usuario}", { usuario })}</Text>
          <Boton variante="texto" onPress={onCerrar}>
            {tr("Cancelar")}
          </Boton>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }} keyboardShouldPersistTaps="handled">
          <Text style={t.ayuda}>
            {tr("Nadie sabrá que has sido tú. Revisamos todas las denuncias. Si estás en peligro, llama al 112.")}
          </Text>
          {MOTIVOS_DENUNCIA.map((m) => (
            <OpcionCard key={m.k} titulo={m.l} descripcion={m.d} active={motivo === m.k} onPress={() => setMotivo(m.k)} />
          ))}
          <Campo
            value={detalle}
            onChangeText={setDetalle}
            multiline
            maxLength={MAX_DETALLE_DENUNCIA}
            placeholder={tr("Cuéntanos qué ha pasado (opcional)")}
            accessibilityLabel={tr("Detalle de la denuncia")}
            style={{ marginTop: 8 }}
          />
          <OpcionCard
            titulo={tr("Bloquear también")}
            descripcion={tr("Dejaréis de veros los dos.")}
            active={bloquear}
            onPress={() => setBloquear((b) => !b)}
          />
          {error ? <Text style={[t.ayuda, { color: C.coral }]}>{error}</Text> : null}
          <Boton variante="oscuro" onPress={enviar} disabled={!motivo || enviando} style={{ marginTop: 8 }}>
            {enviando ? tr("Enviando…") : tr("Enviar denuncia")}
          </Boton>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
