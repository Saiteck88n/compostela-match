import { C, tr, type MiGrupo } from "@compostela/core";
import { Crown, UserMinus, Users } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { avisar, confirmar } from "@/lib/dialogos";
import { fotosDe } from "@/lib/descubrir-remoto";
import { F, t } from "@/lib/estilo";
import { ErrorGrupo, quitarMiembro } from "@/lib/grupos-remoto";
import { supabase } from "@/lib/supabase";
import { Boton, Etiqueta, s } from "./ui";

/**
 * Botón «Integrantes» del chat de grupo y su lista. Quien organiza puede
 * sacar a alguien del grupo. La lista la da el servidor (mis_grupos): no
 * incluye a quien te ha bloqueado o está moderado.
 */
export function IntegrantesGrupo({
  grupo,
  yo,
  alCambiar,
}: {
  grupo: MiGrupo;
  yo: string;
  alCambiar: () => void;
}) {
  const sb = supabase!;
  const [abierto, setAbierto] = useState(false);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const ids = grupo.miembros.map((m) => m.id).join(",");

  useEffect(() => {
    if (!abierto || !ids) return;
    let vivo = true;
    fotosDe(sb, ids.split(",").filter((id) => id !== yo))
      .then((f) => vivo && setFotos(f))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [abierto, ids, sb, yo]);

  function sacar(id: string, usuario: string) {
    confirmar({
      titulo: tr("Sacar a {usuario} del grupo", { usuario }),
      texto: tr("Dejará de ver el chat del grupo y no podrá volver a pedir plaza."),
      boton: tr("Sacar"),
      alAceptar: async () => {
        try {
          await quitarMiembro(sb, grupo.id, id);
          alCambiar();
        } catch (e) {
          avisar(tr("No se ha podido"), e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."));
        }
      },
    });
  }

  return (
    <>
      <Pressable
        onPress={() => setAbierto(true)}
        accessibilityRole="button"
        accessibilityLabel={tr("Integrantes ({n})", { n: grupo.miembros.length })}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, padding: 8, borderRadius: 12, backgroundColor: C.skySoft }}
      >
        <Users size={16} color={C.sky} />
        <Text style={{ fontFamily: F.heavy, color: C.skyDark }}>
          {grupo.ocupadas}/{grupo.plazas}
        </Text>
      </Pressable>

      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <View style={s.modalCabecera}>
            <Text style={t.titulo}>{tr("Integrantes")}</Text>
            <Boton variante="texto" onPress={() => setAbierto(false)}>
              {tr("Cerrar")}
            </Boton>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
            <Text style={t.ayuda}>
              {tr("{nombre} · {ocupadas} de {plazas} plazas", {
                nombre: grupo.nombre,
                ocupadas: grupo.ocupadas,
                plazas: grupo.plazas,
              })}
            </Text>
            {grupo.miembros.map((m) => {
              const soyYo = m.id === yo;
              return (
                <View key={m.id} style={[s.tarjeta, { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 }]}>
                  {fotos[m.id] ? (
                    <Image
                      source={{ uri: fotos[m.id] }}
                      accessibilityLabel={tr("Foto de {usuario}", { usuario: m.usuario })}
                      style={{ width: 44, height: 44, borderRadius: 22 }}
                    />
                  ) : (
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        backgroundColor: m.organiza ? C.gold : C.sky,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontFamily: F.display, color: m.organiza ? C.onGold : "#fff", fontSize: 18 }}>
                        {m.usuario[0]?.toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontFamily: F.display, fontSize: 16, color: C.text }} numberOfLines={1}>
                      {soyYo ? tr("{usuario} (tú)", { usuario: m.usuario }) : m.usuario}
                    </Text>
                    {m.organiza && (
                      <View style={{ flexDirection: "row" }}>
                        <Etiqueta fondo={C.goldSoft} color={C.goldDark}>
                          {tr("Organiza")}
                        </Etiqueta>
                      </View>
                    )}
                  </View>
                  {m.organiza && <Crown size={18} color={C.goldDark} />}
                  {grupo.soy_creador && !soyYo && !m.organiza && (
                    <Boton variante="texto" icon={UserMinus} onPress={() => sacar(m.id, m.usuario)}>
                      {tr("Sacar")}
                    </Boton>
                  )}
                </View>
              );
            })}
            <Text style={[t.ayuda, { fontSize: 11.5, textAlign: "center" }]}>
              {tr("Para ver el perfil de alguien o escribirle en privado, conectad desde Descubre.")}
            </Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
