import {
  C,
  RITMO_LABEL,
  formatFecha,
  rutaPorId,
  textoPlazas,
  type MiGrupo,
  type InvitacionRecibida,
  type SolicitudGrupo,
  tr,
  ENLACE_WHATSAPP,
} from "@compostela/core";
import { router, useFocusEffect } from "expo-router";
import { Calendar, MessageCircle, RefreshCw, Users } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, ScrollView, Text, View, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { avisar, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import {
  ErrorGrupo,
  limpiarFotosGrupo,
  misGrupos,
  misInvitacionesGrupo,
  responderInvitacionGrupo,
  responderSolicitud,
  salirGrupo,
  solicitudesGrupo,
  ponerEnlaceGrupo,
} from "@/lib/grupos-remoto";
import { fotosDe, fotosDeGrupos } from "@/lib/descubrir-remoto";
import { usePerfil } from "@/lib/perfil-store";
import { SIN_RESPUESTAS, respuestasSinVer } from "@/lib/quedadas-remoto";
import { supabase } from "@/lib/supabase";
import { mantenerAlDia } from "@/lib/tiempo-real";
import { InsigniaQuedada, textoRespuestas } from "./InsigniaQuedada";
import { FotoGrupo } from "./FotoGrupo";
import { IntegrantesGrupo } from "./IntegrantesGrupo";
import { InvitacionesGrupo } from "./InvitacionesGrupo";
import { Pantalla } from "./Pantalla";
import { Boton, Etiqueta, Fila, ModoIcon, s, Campo } from "./ui";

const msg = (e: unknown) => (e instanceof ErrorGrupo ? e.message : tr("Algo ha fallado. Inténtalo de nuevo."));

/** Línea con ruta, modo, ritmo y fecha de un grupo. */
function Detalles({ g, fecha, semana }: { g: { ruta_id: string; modo: MiGrupo["modo"]; ritmo: MiGrupo["ritmo"] }; fecha: string | null; semana: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
      <Text style={[t.etiqueta, { letterSpacing: 0 }]}>{rutaPorId(g.ruta_id).nombre}</Text>
      <ModoIcon modo={g.modo} color={C.textDim} />
      <Text style={t.dim}>
        {g.modo === "pie" ? tr("A pie") : tr("Bicicleta")} · {RITMO_LABEL[g.ritmo]}
      </Text>
      {fecha ? (
        <>
          <Calendar size={12} color={C.textDim} />
          <Text style={t.dim}>{semana ? tr("Semana del {formatFecha}", { formatFecha: formatFecha(fecha) }) : formatFecha(fecha)}</Text>
        </>
      ) : null}
    </View>
  );
}

/**
 * Puente con WhatsApp: quien organiza puede poner el enlace de invitación de su
 * grupo y los miembros lo abren desde aquí. Quien solo ha pedido plaza no lo ve.
 */
function EnlaceWhatsApp({ g, onGuardado }: { g: MiGrupo; onGuardado: () => void }) {
  const sb = supabase!;
  const [editando, setEditando] = useState(false);
  const [enlace, setEnlace] = useState(g.enlace_whatsapp ?? "");
  const [guardando, setGuardando] = useState(false);
  const valido = enlace.trim() === "" || ENLACE_WHATSAPP.test(enlace.trim());

  async function guardar() {
    setGuardando(true);
    try {
      await ponerEnlaceGrupo(sb, g.id, enlace.trim());
      setEditando(false);
      onGuardado();
    } catch (e) {
      avisar(tr("No se ha guardado"), e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={{ marginTop: 10, gap: 8 }}>
      {g.enlace_whatsapp && ENLACE_WHATSAPP.test(g.enlace_whatsapp) && !editando ? (
        <Boton
          variante="suave"
          icon={MessageCircle}
          onPress={() => Linking.openURL(g.enlace_whatsapp!).catch(() => avisar(tr("No se ha podido abrir el enlace"), g.enlace_whatsapp!))}
        >
          {tr("Abrir el grupo de WhatsApp")}
        </Boton>
      ) : null}
      {g.soy_creador && !editando ? (
        <Boton variante="texto" onPress={() => setEditando(true)}>
          {g.enlace_whatsapp ? tr("Cambiar el enlace de WhatsApp") : tr("Añadir un enlace de WhatsApp")}
        </Boton>
      ) : null}
      {editando ? (
        <View style={{ gap: 8 }}>
          <Campo
            value={enlace}
            onChangeText={setEnlace}
            placeholder="https://chat.whatsapp.com/…"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            accessibilityLabel={tr("Enlace de invitación de WhatsApp")}
          />
          <Text style={[t.ayuda, { color: valido ? C.textDim : C.coral }]}>
            {valido
              ? tr("Solo lo verán los miembros del grupo. Si cambia quién está en el grupo, restablece el enlace en WhatsApp y actualízalo aquí. Déjalo vacío para quitarlo.")
              : tr("Tiene que ser un enlace de invitación: https://chat.whatsapp.com/…")}
          </Text>
          <Fila>
            <Boton variante="oro" onPress={guardar} disabled={!valido || guardando}>
              {guardando ? tr("Guardando…") : tr("Guardar")}
            </Boton>
            <Boton variante="texto" onPress={() => setEditando(false)}>
              {tr("Cancelar")}
            </Boton>
          </Fila>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Chats → Grupos: tus grupos, su chat y las solicitudes que recibes.
 * Buscar y crear grupos está en Descubre → Grupos (`DescubreGrupos`).
 */
export function GruposServidor() {
  const sb = supabase!;
  const yo = usePerfil().sesion?.user.id ?? "";
  const [mios, setMios] = useState<MiGrupo[]>([]);
  const [fotos, setFotos] = useState<Record<number, string>>({});
  const [invitaciones, setInvitaciones] = useState<InvitacionRecibida[]>([]);
  /** Las fotos de grupo que ya no se usan se borran una vez por visita. */
  const limpiado = useRef(false);
  /** Respuestas a quedadas que aún no has visto, por grupo. */
  const [respuestas, setRespuestas] = useState<Record<number, number>>(SIN_RESPUESTAS.grupos);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [revisando, setRevisando] = useState<MiGrupo | null>(null);
  const [solicitudes, setSolicitudes] = useState<SolicitudGrupo[]>([]);
  const [fotosSolicitudes, setFotosSolicitudes] = useState<Record<string, string>>({});
  const cargar = useCallback(() => {
    let vivo = true;
    respuestasSinVer(sb)
      .then((r) => vivo && setRespuestas(r.grupos))
      .catch(() => {});
    misInvitacionesGrupo(sb)
      .then((i) => vivo && setInvitaciones(i))
      .catch(() => {});
    misGrupos(sb)
      .then((m) => {
        if (!vivo) return;
        setMios(m);
        setError("");
        fotosDeGrupos(sb, m.filter((g) => g.con_foto).map((g) => g.id))
          .then((f) => vivo && setFotos(f))
          .catch(() => {});
        if (yo && !limpiado.current) {
          limpiado.current = true;
          limpiarFotosGrupo(sb, yo, m).catch(() => {});
        }
      })
      .catch((e) => vivo && setError(msg(e)))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [sb, yo]);

  // Al entrar en la pestaña (p. ej. al volver de un chat) y cuando hay algo nuevo.
  useFocusEffect(
    useCallback(() => {
      let anterior = () => {};
      const parar = mantenerAlDia(["grupo", "quedada"], () => {
        anterior();
        anterior = cargar();
      });
      return () => {
        parar();
        anterior();
      };
    }, [cargar]),
  );

  /** Ejecuta una acción, avisa si falla y recarga. */
  async function hacer(accion: () => Promise<unknown>, exito?: [string, string]) {
    if (ocupado) return;
    setOcupado(true);
    try {
      await accion();
      if (exito) avisar(exito[0], exito[1]);
    } catch (e) {
      avisar(tr("No se ha podido"), msg(e));
    } finally {
      setOcupado(false);
      cargar();
    }
  }


  async function abrirSolicitudes(g: MiGrupo) {
    try {
      const lista = await solicitudesGrupo(sb, g.id);
      setSolicitudes(lista);
      setRevisando(g);
      // Quien organiza ve la cara de quien pide plaza.
      if (lista.length) {
        fotosDe(sb, lista.map((x) => x.usuario_id))
          .then(setFotosSolicitudes)
          .catch(() => {});
      }
    } catch (e) {
      avisar(tr("No se ha podido"), msg(e));
    }
  }

  async function responder(usuario: string, aceptar: boolean) {
    if (!revisando || ocupado) return;
    setOcupado(true);
    try {
      await responderSolicitud(sb, revisando.id, usuario, aceptar);
      setSolicitudes((l) => l.filter((x) => x.usuario_id !== usuario));
    } catch (e) {
      avisar(tr("No se ha podido"), msg(e));
    } finally {
      setOcupado(false);
      cargar();
    }
  }

  function salir(g: MiGrupo) {
    const pendiente = g.estado === "pendiente";
    confirmar({
      titulo: pendiente ? tr("¿Retirar la solicitud?") : tr("¿Salir de {nombre}?", { nombre: g.nombre }),
      texto: pendiente
        ? tr("Podrás volver a pedir plaza mientras el grupo tenga sitio.")
        : g.soy_creador
          ? tr("Organizará la persona que lleve más tiempo en el grupo. Si no queda nadie, el grupo se cierra.")
          : tr("Dejarás de ver el chat del grupo."),
      boton: pendiente ? tr("Retirar") : tr("Salir"),
      alAceptar: () => hacer(() => salirGrupo(sb, g.id)),
    });
  }

  return (
    <Pantalla>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <View>
          <Text style={t.etiqueta}>{tr("GRUPOS")}</Text>
          <Text style={t.titulo}>{tr("Tus grupos")}</Text>
        </View>
        <Boton variante="suave" icon={Users} onPress={() => router.navigate("/descubre?ver=grupos")} style={{ paddingVertical: 10 }}>
          {tr("Buscar grupos")}
        </Boton>
      </View>

      {cargando ? (
        <ActivityIndicator color={C.sky} style={{ marginVertical: 24 }} />
      ) : error ? (
        <View style={[s.tarjeta, { gap: 12, alignItems: "center", marginBottom: 20 }]}>
          <Text style={[t.ayuda, { color: C.coral, textAlign: "center" }]}>{error}</Text>
          <Boton variante="suave" icon={RefreshCw} onPress={cargar}>
            {tr("Reintentar")}
          </Boton>
        </View>
      ) : null}

      <InvitacionesGrupo
        lista={invitaciones}
        ocupado={ocupado}
        onResponder={(id, si) => hacer(() => responderInvitacionGrupo(sb, id, si))}
      />

      {!cargando && mios.length === 0 && invitaciones.length === 0 && (
        <View style={[s.tarjeta, { alignItems: "center", gap: 8, backgroundColor: C.cardSoft, borderStyle: "dashed", marginBottom: 20 }]}>
          <Users color={C.sky} />
          <Text style={[t.ayuda, { fontSize: 13, textAlign: "center" }]}>
            {tr("Aún no estás en ningún grupo. Búscalos o crea uno en Descubre → Grupos.")}
          </Text>
        </View>
      )}

      <View style={{ gap: 12, marginBottom: 28 }}>
        {mios.map((g) => (
          <View key={g.id} style={[s.tarjeta, { borderRadius: 16, borderColor: g.estado === "miembro" ? C.gold : C.line }]}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              {g.con_foto && <FotoGrupo nombre={g.nombre} uri={fotos[g.id]} />}
              <Text style={{ fontFamily: F.display, fontSize: 17, color: C.text, flex: 1 }}>{g.nombre}</Text>
              <Etiqueta>{g.estado === "pendiente" ? tr("Solicitud enviada") : textoPlazas(g.ocupadas, g.plazas)}</Etiqueta>
            </View>
            <Detalles g={g} fecha={g.fecha_inicio} semana={g.estado === "pendiente"} />
            {g.descripcion ? <Text style={[t.cuerpo, { fontSize: 13, marginTop: 8 }]}>{g.descripcion}</Text> : null}
            {g.miembros.length > 0 && (
              <IntegrantesGrupo enTarjeta grupo={g} yo={yo} foto={fotos[g.id]} alCambiar={cargar} />
            )}
            {!g.vigente && <Text style={[t.dim, { marginTop: 8 }]}>{tr("El viaje de este grupo ya ha terminado.")}</Text>}
            {respuestas[g.id] ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 }}>
                <InsigniaQuedada n={respuestas[g.id]} />
                <Text style={[t.cuerpo, { fontFamily: F.bold, fontSize: 14, flex: 1 }]}>{textoRespuestas(respuestas[g.id])}</Text>
              </View>
            ) : null}
            <Fila style={{ marginTop: 12 }}>
              {g.estado === "miembro" && g.vigente && (
                <Boton
                  variante="oro"
                  icon={MessageCircle}
                  onPress={() => router.push({ pathname: "/grupo/[id]", params: { id: String(g.id) } })}
                >
                  {g.sin_leer > 0 ? (g.sin_leer === 1 ? tr("Chat (1 nuevo)") : tr("Chat ({n} nuevos)", { n: g.sin_leer })) : tr("Chat")}
                </Boton>
              )}
              {g.soy_creador && g.solicitudes > 0 && (
                <Boton variante="oscuro" onPress={() => abrirSolicitudes(g)}>
                  {tr("Solicitudes ({solicitudes})", { solicitudes: g.solicitudes })}
                </Boton>
              )}
              <Boton variante="texto" onPress={() => salir(g)} disabled={ocupado}>
                {g.estado === "pendiente" ? tr("Retirar solicitud") : tr("Salir")}
              </Boton>
            </Fila>
            {g.estado === "miembro" && g.vigente && <EnlaceWhatsApp g={g} onGuardado={cargar} />}
          </View>
        ))}
      </View>

      <Modal visible={revisando !== null} animationType="slide" onRequestClose={() => setRevisando(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <View style={s.modalCabecera}>
            <Text style={t.titulo}>{tr("Solicitudes")}</Text>
            <Boton variante="texto" onPress={() => setRevisando(null)}>
              {tr("Cerrar")}
            </Boton>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            {solicitudes.length === 0 ? (
              <Text style={[t.ayuda, { textAlign: "center", marginTop: 24 }]}>{tr("No quedan solicitudes por responder.")}</Text>
            ) : (
              solicitudes.map((x) => (
                <View key={x.usuario_id} style={[s.tarjeta, { gap: 6 }]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    {fotosSolicitudes[x.usuario_id] ? (
                      <Image
                        source={{ uri: fotosSolicitudes[x.usuario_id] }}
                        accessibilityLabel={tr("Foto de {usuario}", { usuario: x.usuario })}
                        style={{ width: 52, height: 52, borderRadius: 26 }}
                      />
                    ) : (
                      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.skySoft, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontFamily: F.display, fontSize: 20, color: C.skyDark }}>{x.usuario[0]?.toUpperCase()}</Text>
                      </View>
                    )}
                    <Text style={{ fontFamily: F.display, fontSize: 17, color: C.text, flex: 1 }}>
                      {x.usuario} · {x.edad_tramo}
                    </Text>
                  </View>
                  {x.presentacion ? (
                    <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 10 }}>
                      <Text style={[t.cuerpo, { fontSize: 14 }]}>{`«${x.presentacion}»`}</Text>
                    </View>
                  ) : null}
                  <Text style={t.dim}>
                    {x.modo === "pie" ? tr("A pie") : tr("Bicicleta")} · {RITMO_LABEL[x.ritmo]}
                    {x.semanas_coincidencia > 0
                      ? (x.semanas_coincidencia === 1 ? tr(" · Coincidís 1 semana") : tr(" · Coincidís {n} semanas", { n: x.semanas_coincidencia }))
                      : ""}
                  </Text>
                  {x.descripcion ? <Text style={[t.cuerpo, { fontSize: 13 }]}>{x.descripcion}</Text> : null}
                  <Fila style={{ marginTop: 6 }}>
                    <Boton variante="oro" disabled={ocupado} onPress={() => responder(x.usuario_id, true)}>
                      {tr("Aceptar")}
                    </Boton>
                    <Boton variante="suave" disabled={ocupado} onPress={() => responder(x.usuario_id, false)}>
                      {tr("Rechazar")}
                    </Boton>
                  </Fila>
                </View>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </Pantalla>
  );
}
