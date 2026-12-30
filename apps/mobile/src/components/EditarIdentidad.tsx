import {
  C,
  MAX_USUARIO,
  limpiarUsuario,
  problemaUsuario,
  tr,
} from "@compostela/core";
import { Camera, ImageIcon } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Image, Modal, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { t } from "@/lib/estilo";
import { elegirFoto } from "@/lib/foto";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { MasFotos } from "./MasFotos";
import { Boton, Campo, Pregunta, s } from "./ui";

/**
 * Hoja para cambiar el nombre de usuario y la foto. Se guarda con un botón
 * (no al vuelo): la foto se sube entera y el nombre puede estar cogido.
 */
export function EditarIdentidad({ visible, onCerrar }: { visible: boolean; onCerrar: () => void }) {
  const { perfil, guardar } = usePerfilSeguro();
  const [usuario, setUsuario] = useState(perfil.usuario);
  const [foto, setFoto] = useState(perfil.foto);
  const [cargandoFoto, setCargandoFoto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const problema = problemaUsuario(usuario);
  const sinCambios = limpiarUsuario(usuario) === perfil.usuario && foto === perfil.foto;

  function cerrar() {
    // Al cerrar sin guardar se descarta lo editado.
    setUsuario(perfil.usuario);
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
    const r = await guardar({ ...perfil, usuario: limpiarUsuario(usuario), foto });
    setGuardando(false);
    if (r.ok) onCerrar();
    else setError(r.error);
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={cerrar}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={s.modalCabecera}>
          <Text style={t.titulo}>{tr("Tu nombre y tu foto")}</Text>
          <Boton variante="texto" onPress={cerrar}>
            {tr("Cancelar")}
          </Boton>
        </View>
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 20, width: "100%", maxWidth: 640, alignSelf: "center" }}
          keyboardShouldPersistTaps="handled"
        >
          <Pregunta titulo={tr("Tu foto")}>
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
              </View>
            </View>
            <Text style={[t.ayuda, { marginTop: 8 }]}>
              {tr("Se recorta cuadrada, se reduce y se le quitan los datos de ubicación.")}
            </Text>
          </Pregunta>

          <MasFotos />

          <Pregunta titulo={tr("Nombre de usuario")} ayuda={tr("Tu nombre o apodo, como quieras que te llamen en el Camino. Puede llevar espacios y tildes.")}>
            <Campo
              value={usuario}
              onChangeText={setUsuario}
              placeholder={tr("Ej: José Luis")}
              maxLength={MAX_USUARIO + 4}
              autoCorrect={false}
              accessibilityLabel={tr("Nombre de usuario")}
            />
            {problema && usuario.trim() ? (
              <Text style={[t.ayuda, { color: C.coral, marginTop: 6 }]}>{tr("Falta {problema}.", { problema })}</Text>
            ) : null}
          </Pregunta>

          {error ? (
            <Text accessibilityRole="alert" style={[t.ayuda, { color: C.coral }]}>
              {error}
            </Text>
          ) : null}

          <Boton
            variante="oro"
            onPress={guardarCambios}
            disabled={guardando || cargandoFoto || !!problema || sinCambios}
          >
            {guardando ? tr("Guardando…") : tr("Guardar cambios")}
          </Boton>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
