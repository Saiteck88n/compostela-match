import { C, tr } from "@compostela/core";
import { Camera, ImageIcon } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Image, Modal, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { t } from "@/lib/estilo";
import { elegirFoto } from "@/lib/foto";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { MasFotos } from "./MasFotos";
import { Boton, Pregunta, s } from "./ui";

/**
 * Hoja para cambiar la foto principal (se guarda con un botón) y añadir o
 * quitar las demás (al momento). El nombre no se cambia: lo impide el servidor.
 */
export function EditarFotos({ visible, onCerrar }: { visible: boolean; onCerrar: () => void }) {
  const { perfil, guardar } = usePerfilSeguro();
  const [foto, setFoto] = useState(perfil.foto);
  const [cargandoFoto, setCargandoFoto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const sinCambios = foto === perfil.foto;

  function cerrar() {
    // Al cerrar sin guardar se descarta lo editado.
    setFoto(perfil.foto);
    setError("");
    onCerrar();
  }

  async function cambiarFoto(origen: "galeria" | "camara") {
    setError("");
    setCargandoFoto(true);
    const r = await elegirFoto(origen);
    setCargandoFoto(false);
    if (r.ok) setFoto(r.dataUrl);
    else if (!r.cancelada) setError(r.error);
  }

  async function guardarCambios() {
    setGuardando(true);
    setError("");
    const r = await guardar({ ...perfil, foto });
    setGuardando(false);
    if (r.ok) onCerrar();
    else setError(r.error);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={cerrar}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={s.modalCabecera}>
          <Text style={t.titulo}>{tr("Tus fotos")}</Text>
          <Boton variante="texto" onPress={cerrar}>
            {tr("Cancelar")}
          </Boton>
        </View>
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 20, width: "100%", maxWidth: 640, alignSelf: "center" }}
          keyboardShouldPersistTaps="handled"
        >
          <Pregunta titulo={tr("Foto principal")}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              <View
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 42,
                  overflow: "hidden",
                  backgroundColor: C.cardSoft,
                  borderWidth: 2,
                  borderColor: C.gold,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {cargandoFoto ? (
                  <ActivityIndicator color={C.sky} />
                ) : (
                  <Image source={{ uri: foto }} style={{ width: "100%", height: "100%" }} accessibilityLabel={tr("Tu foto de perfil")} />
                )}
              </View>
              <View style={{ flex: 1, gap: 8 }}>
                <Boton icon={ImageIcon} onPress={() => cambiarFoto("galeria")} disabled={cargandoFoto || guardando}>
                  {tr("Elegir otra foto")}
                </Boton>
                <Boton variante="suave" icon={Camera} onPress={() => cambiarFoto("camara")} disabled={cargandoFoto || guardando}>
                  {tr("Hacer foto")}
                </Boton>
                {sinCambios ? null : (
                  <Boton variante="texto" onPress={() => setFoto(perfil.foto)} disabled={cargandoFoto || guardando}>
                    {tr("Dejar la que tenía")}
                  </Boton>
                )}
              </View>
            </View>
            <Text style={[t.ayuda, { marginTop: 8 }]}>
              {tr("Se recorta cuadrada, se reduce y se le quitan los datos de ubicación.")}{" "}
              {tr("Sin desnudos ni imágenes sexuales o violentas: se quitan y puedes perder la cuenta.")}
            </Text>
          </Pregunta>

          {error ? (
            <Text accessibilityRole="alert" style={[t.ayuda, { color: C.coral }]}>
              {error}
            </Text>
          ) : null}

          <Boton
            variante="oro"
            onPress={guardarCambios}
            disabled={guardando || cargandoFoto || sinCambios}
          >
            {guardando ? tr("Guardando…") : tr("Guardar cambios")}
          </Boton>

          <MasFotos />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
