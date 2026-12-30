import {
  C,
  FILTRO_GRUPOS_TODOS,
  grupoEnBlanco,
  RITMO_LABEL,
  formatFecha,
  hoyISO,
  grupoValido,
  rutaYSalida,
  textoPlazas,
  tr,
  type FiltroGrupos,
  type GrupoDescubrir,
  type Modo,
  type NuevoGrupo,
} from "@compostela/core";
import { router } from "expo-router";
import { Calendar, Lock, Plus, RefreshCw, RotateCcw, Send, Sparkles, Users, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import {
  ErrorGrupo,
  crearGrupo,
  descartarGrupo,
  descubrirGrupos,
  recuperarGruposDescartados,
  solicitarUnirse,
} from "@/lib/grupos-remoto";
import { ofrecerAvisos } from "@/lib/ofrecer-avisos";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { usePlan } from "@/lib/plan";
import { supabase } from "@/lib/supabase";
import { Compatibilidad } from "./Compatibilidad";
import { CampoFecha } from "./campos";
import { FormGrupo } from "./FormGrupo";
import { Pantalla } from "./Pantalla";
import { TarjetaDeslizable } from "./TarjetaDeslizable";
import { Boton, Campo, Etiqueta, Fila, ModoIcon, s } from "./ui";

const msg = (e: unknown) => (e instanceof ErrorGrupo ? e.message : tr("Algo ha fallado. Inténtalo de nuevo."));

/** Con pocas tarjetas en el mazo se piden más (los ya vistos no se repiten). */
const RECARGAR_CON = 3;

/** Botón pequeño de filtro (seleccionado o no). */
function Chip({ activo, onPress, children }: { activo: boolean; onPress: () => void; children: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      style={{
        minHeight: 36,
        paddingHorizontal: 12,
        borderRadius: 999,
        justifyContent: "center",
        backgroundColor: activo ? C.goldSoft : C.cardSoft,
        borderWidth: 1.5,
        borderColor: activo ? C.gold : C.cardSoft,
      }}
    >
      <Text style={{ fontFamily: F.heavy, fontSize: 12.5, color: activo ? C.goldDark : C.textDim }}>{children}</Text>
    </Pressable>
  );
}

/**
 * Descubre → Grupos: un grupo cada vez, como las personas.
 * «No» lo descarta (no vuelve a salir); «Sí» pide plaza y decide quien organiza.
 */
export function DescubreGrupos() {
  const sb = supabase!;
  const { perfil } = usePerfilSeguro();
  const plan = usePlan();
  const [filtro, setFiltro] = useState<FiltroGrupos>(FILTRO_GRUPOS_TODOS);
  const [mazo, setMazo] = useState<GrupoDescubrir[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  /** Ya no quedan más en el servidor con este filtro. */
  const [agotado, setAgotado] = useState(false);
  /** Grupos que ya han pasado por el mazo: no se repiten aunque el servidor los devuelva. */
  const vistos = useRef(new Set<number>());
  const [conFechas, setConFechas] = useState(false);
  const [creando, setCreando] = useState(false);
  const [nuevo, setNuevo] = useState<NuevoGrupo>(() => grupoEnBlanco(perfil));
  /** Grupo en el que se está escribiendo la presentación para pedir plaza. */
  const [pidiendo, setPidiendo] = useState<GrupoDescubrir | null>(null);
  const [presentacion, setPresentacion] = useState("");

  // Carga desde cero: al entrar, al cambiar el filtro y con «Buscar de nuevo».
  const [recarga, setRecarga] = useState(0);
  useEffect(() => {
    let vivo = true;
    descubrirGrupos(sb, filtro)
      .then((lista) => {
        if (!vivo) return;
        vistos.current = new Set(lista.map((g) => g.id));
        setMazo(lista);
        setAgotado(lista.length < 50);
        setError("");
      })
      .catch((e) => vivo && setError(msg(e)))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [sb, filtro, recarga]);

  function recargar() {
    setCargando(true);
    setRecarga((n) => n + 1);
  }
  function cambiarFiltro(f: (actual: FiltroGrupos) => FiltroGrupos) {
    setCargando(true);
    setFiltro(f);
  }

  // Quedan pocas: se piden más mientras se decide la actual (sin repetir).
  const pidiendoMas = useRef(false);
  const quedan = mazo.length;
  useEffect(() => {
    if (cargando || agotado || quedan === 0 || quedan > RECARGAR_CON || pidiendoMas.current) return;
    pidiendoMas.current = true;
    let vivo = true;
    descubrirGrupos(sb, filtro)
      .then((lista) => {
        if (!vivo) return;
        const nuevos = lista.filter((g) => !vistos.current.has(g.id));
        nuevos.forEach((g) => vistos.current.add(g.id));
        setMazo((m) => [...m, ...nuevos]);
        if (nuevos.length === 0) setAgotado(true);
      })
      .catch(() => {})
      .finally(() => {
        pidiendoMas.current = false;
      });
    return () => {
      vivo = false;
    };
  }, [sb, filtro, quedan, cargando, agotado]);

  const actual = mazo[0];
  const siguiente = () => setMazo((m) => m.slice(1));

  async function decir(hacia: "juntos" | "pasar") {
    if (!actual || ocupado) return;
    if (hacia === "juntos") {
      setPresentacion("");
      setPidiendo(actual);
      return;
    }
    setOcupado(true);
    try {
      await descartarGrupo(sb, actual.id);
      siguiente();
    } catch (e) {
      avisar(tr("No se ha podido guardar"), msg(e));
    } finally {
      setOcupado(false);
    }
  }

  async function enviarPeticion() {
    const g = pidiendo;
    if (!g || ocupado) return;
    setOcupado(true);
    try {
      await solicitarUnirse(sb, g.id, presentacion);
      setPidiendo(null);
      setMazo((m) => m.filter((x) => x.id !== g.id));
      void ofrecerAvisos("grupo");
      avisar(tr("Solicitud enviada"), tr("Quien organiza el grupo la revisará. La verás en Chats → Grupos."));
    } catch (e) {
      avisar(tr("No se ha podido"), msg(e));
    } finally {
      setOcupado(false);
    }
  }

  async function recuperar() {
    if (ocupado) return;
    setOcupado(true);
    try {
      const n = await recuperarGruposDescartados(sb);
      if (n === 0) avisar(tr("No hay grupos descartados"), tr("Cuando digas «no» a un grupo, podrás recuperarlo desde aquí."));
      recargar();
    } catch (e) {
      avisar(tr("No se ha podido"), msg(e));
    } finally {
      setOcupado(false);
    }
  }

  /** El formulario parte de tu perfil de ahora (puede haber cambiado desde que se abrió la pestaña). */
  function empezarACrear() {
    setNuevo((n) => (n.nombre || n.descripcion ? n : grupoEnBlanco(perfil)));
    setCreando(true);
  }

  function crear() {
    if (!grupoValido(nuevo) || ocupado) return;
    setOcupado(true);
    crearGrupo(sb, nuevo)
      .then(() => {
        setNuevo(grupoEnBlanco(perfil));
        setCreando(false);
        // El grupo nuevo es tuyo: se ve (y se habla) en Chats → Grupos.
        router.navigate("/chats?ver=grupos");
      })
      .catch((e) => avisar(tr("No se ha podido"), msg(e)))
      .finally(() => setOcupado(false));
  }

  const cambiarModo = (modo: Modo | null) => cambiarFiltro((f) => ({ ...f, modo: f.modo === modo ? null : modo }));

  return (
    <Pantalla>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={t.etiqueta}>{tr("GRUPOS")}</Text>
          <Text style={t.titulo}>{tr("Grupos con plazas")}</Text>
        </View>
        <Boton variante={creando ? "suave" : "oro"} icon={Plus} onPress={() => (creando ? setCreando(false) : empezarACrear())} style={{ paddingVertical: 10 }}>
          {creando ? tr("Cancelar") : tr("Crear grupo")}
        </Boton>
      </View>

      {creando && <FormGrupo nuevo={nuevo} setNuevo={setNuevo} onPublicar={crear} publicando={ocupado} />}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        <Chip activo={!filtro.soloMiRuta} onPress={() => cambiarFiltro((f) => ({ ...f, soloMiRuta: false }))}>
          {tr("Todas las rutas")}
        </Chip>
        <Chip activo={filtro.soloMiRuta} onPress={() => cambiarFiltro((f) => ({ ...f, soloMiRuta: true }))}>
          {tr("Mi ruta")}
        </Chip>
        <Chip activo={filtro.modo === "pie"} onPress={() => cambiarModo("pie")}>
          {tr("A pie")}
        </Chip>
        <Chip activo={filtro.modo === "bici"} onPress={() => cambiarModo("bici")}>
          {tr("Bicicleta")}
        </Chip>
        <Chip activo={conFechas || !!filtro.desde || !!filtro.hasta} onPress={() => setConFechas((v) => !v)}>
          {tr("Fechas")}
        </Chip>
      </View>

      {conFechas && (
        <View style={[s.tarjeta, { gap: 10, marginBottom: 16 }]}>
          <Text style={t.dim}>{tr("Grupos que salen entre")}</Text>
          <CampoFecha
            valor={filtro.desde}
            maximo={filtro.hasta || undefined}
            etiqueta={tr("Desde qué fecha")}
            onCambio={(desde) => cambiarFiltro((f) => ({ ...f, desde }))}
          />
          <CampoFecha
            valor={filtro.hasta}
            minimo={filtro.desde || hoyISO()}
            etiqueta={tr("Hasta qué fecha")}
            onCambio={(hasta) => cambiarFiltro((f) => ({ ...f, hasta }))}
          />
          <Text style={[t.ayuda, { fontSize: 12.5 }]}>{tr("Se busca por semanas. Los grupos sin fecha no salen.")}</Text>
          {filtro.desde || filtro.hasta ? (
            <Boton variante="texto" icon={X} onPress={() => cambiarFiltro((f) => ({ ...f, desde: "", hasta: "" }))}>
              {tr("Quitar las fechas")}
            </Boton>
          ) : null}
        </View>
      )}

      {cargando ? (
        <ActivityIndicator color={C.sky} style={{ marginTop: 40 }} />
      ) : error ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 12 }]}>
          <Text style={[t.ayuda, { textAlign: "center" }]}>{error}</Text>
          <Boton icon={RefreshCw} onPress={recargar}>
            {tr("Reintentar")}
          </Boton>
        </View>
      ) : !actual ? (
        <View style={[s.tarjeta, { alignItems: "center", gap: 10, borderStyle: "dashed" }]}>
          <Users color={C.sky} />
          <Text style={[t.cuerpo, { textAlign: "center" }]}>{tr("No hay más grupos por ahora.")}</Text>
          <Text style={[t.ayuda, { textAlign: "center" }]}>
            {tr("Crea el tuyo: quien busque compañía en tu ruta lo verá aquí.")}
          </Text>
          <Boton variante="oro" icon={Plus} onPress={empezarACrear}>
            {tr("Crear grupo")}
          </Boton>
          <Boton variante="suave" icon={RefreshCw} onPress={recargar}>
            {tr("Buscar de nuevo")}
          </Boton>
          {plan?.premium ? (
            <Boton variante="texto" icon={RotateCcw} onPress={recuperar} disabled={ocupado}>
              {tr("Volver a ver los grupos que descarté")}
            </Boton>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Lock size={13} color={C.textDim} />
              <Text style={[t.ayuda, { fontSize: 12.5 }]}>
                {tr("Volver a ver los grupos que descartaste es parte del Pase del Camino.")}
              </Text>
            </View>
          )}
        </View>
      ) : (
        <>
          <TarjetaDeslizable idTarjeta={String(actual.id)} desactivada={ocupado} onDeslizar={decir}>
            <View style={[s.tarjeta, { padding: 20, gap: 12 }]}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.skySoft, alignItems: "center", justifyContent: "center" }}>
                  <Users size={24} color={C.skyDark} />
                </View>
                <Etiqueta>{textoPlazas(actual.ocupadas, actual.plazas)}</Etiqueta>
              </View>
              <Text style={{ fontFamily: F.display, fontSize: 21, color: C.text }}>{actual.nombre}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <Text style={[t.etiqueta, { letterSpacing: 0 }]}>{rutaYSalida(actual.ruta_id, actual.etapa_inicio)}</Text>
                {actual.ruta_id !== perfil.rutaId ? (
                  <Etiqueta fondo={C.cardSoft} color={C.textDim}>
                    {tr("Otra ruta")}
                  </Etiqueta>
                ) : null}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <ModoIcon modo={actual.modo} color={C.textDim} />
                <Text style={t.dim}>
                  {actual.modo === "pie" ? tr("A pie") : tr("Bicicleta")} · {RITMO_LABEL[actual.ritmo]}
                </Text>
                {actual.semana_inicio ? (
                  <>
                    <Calendar size={12} color={C.textDim} />
                    <Text style={t.dim}>{tr("Semana del {formatFecha}", { formatFecha: formatFecha(actual.semana_inicio) })}</Text>
                  </>
                ) : null}
              </View>
              {actual.semanas_coincidencia > 0 && (
                <Fila>
                  <Etiqueta fondo={C.goldSoft} color={C.goldDark}>
                    {actual.semanas_coincidencia === 1
                      ? tr("Coincidís 1 semana")
                      : tr("Coincidís {n} semanas", { n: actual.semanas_coincidencia })}
                  </Etiqueta>
                </Fila>
              )}
              {actual.descripcion ? <Text style={[t.cuerpo, { lineHeight: 21 }]}>{actual.descripcion}</Text> : null}
              <Compatibilidad score={actual.puntuacion} />
            </View>
          </TarjetaDeslizable>

          <View style={{ flexDirection: "row", justifyContent: "center", gap: 24, marginTop: 20 }}>
            <Pressable
              onPress={() => decir("pasar")}
              disabled={ocupado}
              accessibilityRole="button"
              accessibilityLabel={tr("No me interesa")}
              style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.coralSoft, alignItems: "center", justifyContent: "center" }}
            >
              <X color={C.coral} />
            </Pressable>
            <Pressable
              onPress={() => decir("juntos")}
              disabled={ocupado}
              accessibilityRole="button"
              accessibilityLabel={tr("Pedir plaza")}
              style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" }}
            >
              <Sparkles color={C.onGold} />
            </Pressable>
          </View>
          <Text style={[t.ayuda, { textAlign: "center", fontSize: 13, marginTop: 10 }]}>
            {tr("Desliza a la derecha para pedir plaza o a la izquierda si no te interesa.")}{" "}
            {tr("Quien organiza el grupo decide si entras.")}
          </Text>
        </>
      )}

      <Modal visible={pidiendo !== null} transparent animationType="fade" onRequestClose={() => setPidiendo(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0, 20, 70, 0.55)", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <View style={[s.tarjeta, { width: "100%", maxWidth: 420, gap: 10, padding: 20 }]}>
            <Text style={t.titulo}>{tr("Pedir plaza en {nombre}", { nombre: pidiendo?.nombre ?? "" })}</Text>
            <Campo
              value={presentacion}
              onChangeText={(v) => setPresentacion(v.slice(0, 280))}
              multiline
              placeholder={tr("Preséntate: de dónde sales, tu ritmo, qué buscas… (opcional)")}
              accessibilityLabel={tr("Preséntate a quien organiza")}
              style={{ minHeight: 72 }}
            />
            <Text style={[t.ayuda, { textAlign: "right" }]}>{`${presentacion.length}/280`}</Text>
            <Text style={[t.ayuda, { fontSize: 12.5 }]}>
              {tr("Para decidir, quien organiza verá tu foto, tu tramo de edad, tu descripción, tus idiomas, tu ruta, desde dónde y qué semana sales, cómo caminas, tu forma de ser, si madrugas, qué te gusta, dónde duermes, desde qué mes estás en Yagora y si tu perfil está verificado. No verá tu edad ni tu fecha exactas.")}
            </Text>
            <Fila>
              <Boton variante="oro" icon={Send} onPress={enviarPeticion} disabled={ocupado}>
                {tr("Enviar petición")}
              </Boton>
              <Boton variante="texto" onPress={() => setPidiendo(null)}>
                {tr("Cancelar")}
              </Boton>
            </Fila>
          </View>
        </View>
      </Modal>
    </Pantalla>
  );
}
