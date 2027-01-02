import {
  C,
  MOTIVOS_DENUNCIA,
  tr,
  localeApp,
} from "@compostela/core";
import { Redirect, router } from "expo-router";
import { ChevronLeft, RefreshCw, ShieldAlert } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ColaReclamaciones } from "@/components/ColaReclamaciones";
import { ColaVerificaciones } from "@/components/ColaVerificaciones";
import { FotoGrupo } from "@/components/FotoGrupo";
import { fotosDeGrupos, galeriaDe } from "@/lib/descubrir-remoto";
import { Boton, Etiqueta, Fila, OpcionCard, s } from "@/components/ui";
import { avisar, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import {
  ErrorModeracion,
  borrarFotosRetiradas,
  cambiarAvisoCorreo,
  denunciasPendientes,
  miAvisoCorreo,
  moderar,
  type DenunciaPendiente,
} from "@/lib/moderacion-remoto";
import { supabase } from "@/lib/supabase";

const etiquetaMotivo = (k: string) => MOTIVOS_DENUNCIA.find((m) => m.k === k)?.l ?? k;

/** Cola de moderación: solo la ven quienes son moderadores (lo decide el servidor). */
/** Sin servidor (modo local) no hay chats ni moderación: vuelta al inicio. */
export default function Moderacion() {
  if (!supabase) return <Redirect href="/" />;
  return <ModeracionServidor />;
}

function ModeracionServidor() {
  const sb = supabase!;
  const [cola, setCola] = useState<DenunciaPendiente[]>([]);
  const [fotos, setFotos] = useState<Record<number, string>>({});
  /** Denuncias cuyas fotos ya se han mirado: antes no se puede decidir. */
  const [miradas, setMiradas] = useState<number[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [quedanFicheros, setQuedanFicheros] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [recarga, setRecarga] = useState(0);
  const [reclamaciones, setReclamaciones] = useState(0);
  const [correo, setCorreo] = useState<boolean | null>(null);
  useEffect(() => {
    miAvisoCorreo(sb).then(setCorreo).catch(() => {});
  }, [sb]);

  async function cambiarCorreo(activo: boolean) {
    setCorreo(activo);
    try {
      await cambiarAvisoCorreo(sb, activo);
    } catch (e) {
      setCorreo(!activo);
      avisar(tr("No se ha guardado"), e instanceof ErrorModeracion ? e.message : tr("Inténtalo de nuevo."));
    }
  }

  useEffect(() => {
    let vivo = true;
    denunciasPendientes(sb)
      .then((c) => {
        if (!vivo) return;
        setCola(c);
        setError("");
        borrarFotosRetiradas(sb).then((ok) => vivo && setQuedanFicheros(!ok));
        fotosDeGrupos(sb, c.flatMap((d) => d.grupo_id ?? []).slice(0, 50))
          .then((f) => vivo && setFotos(f))
          .catch(() => {});
      })
      .catch((e) => vivo && setError(e instanceof ErrorModeracion ? e.message : tr("Algo ha fallado.")))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [sb, recarga]);

  function recargar() {
    setCargando(true);
    setMiradas([]); // puede haber fotos nuevas en la misma denuncia
    setRecarga((n) => n + 1);
  }

  function decidir(d: DenunciaPendiente, estado: "confirmada" | "descartada", suspender: boolean) {
    const nombre = d.usuario ?? tr("esta cuenta");
    let titulo = tr("Confirmar la denuncia");
    let texto = d.motivo === "menor" ? tr("Queda registrada como confirmada. Si su perfil está oculto, sigue oculto.") : tr("Queda registrada como confirmada, sin ocultar el perfil.");
    let boton = tr("Confirmar");
    if (d.fotos_denunciadas) {
      titulo = tr("Quitar las fotos");
      texto = tr("Las fotos denunciadas se borran y no se pueden recuperar. Si pueden ser delito, avisa antes a la policía.");
      boton = tr("Quitar las fotos");
    }
    if (estado === "descartada") {
      titulo = tr("Descartar la denuncia");
      texto = d.fotos_ocultas
        ? tr("Si no le quedan más denuncias, su perfil y sus fotos vuelven a verse.")
        : tr("Si no le quedan más denuncias, su perfil vuelve a verse.");
      boton = tr("Descartar");
    } else if (suspender) {
      titulo = tr("Ocultar a {nombre}", { nombre });
      texto = d.fotos_denunciadas
        ? tr("Su perfil deja de verse en Descubre, conexiones y grupos. Las fotos denunciadas se borran y no se pueden recuperar. Si pueden ser delito, avisa antes a la policía.")
        : tr("Su perfil deja de verse en Descubre, conexiones y grupos hasta que se revise de nuevo.");
      boton = tr("Ocultar");
    }
    confirmar({
      titulo,
      texto,
      boton,
      alAceptar: async () => {
        setOcupado(true);
        try {
          await moderar(sb, d.id, estado, suspender);
          setReclamaciones((n) => n + 1);
          setCola((c) => c.filter((x) => x.id !== d.id));
          if (d.fotos_denunciadas && estado === "confirmada") setQuedanFicheros(!(await borrarFotosRetiradas(sb)));
        } catch (e) {
          avisar(tr("No se ha guardado"), e instanceof ErrorModeracion ? e.message : tr("Inténtalo de nuevo."));
        } finally {
          setOcupado(false);
        }
      },
    });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={tr("Volver")} hitSlop={10} style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}>
          <ChevronLeft color={C.text} />
        </Pressable>
        <Text style={[t.titulo, { flex: 1 }]}>{tr("Moderación")}</Text>
        <Pressable onPress={recargar} accessibilityRole="button" accessibilityLabel={tr("Recargar")} hitSlop={10} style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <RefreshCw size={18} color={C.sky} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, width: "100%", maxWidth: 640, alignSelf: "center" }}>
        <ColaReclamaciones recarga={recarga + reclamaciones} />
        <ColaVerificaciones />
        {quedanFicheros ? <Text style={[t.ayuda, { color: C.coral }]}>{tr("Alguna foto retirada no se ha podido borrar. Pulsa «Recargar».")}</Text> : null}
        {cargando ? (
          <ActivityIndicator color={C.sky} style={{ marginTop: 32 }} />
        ) : error ? (
          <Text style={[t.ayuda, { color: C.coral }]}>{error}</Text>
        ) : cola.length === 0 ? (
          <View style={[s.tarjeta, { alignItems: "center", gap: 8 }]}>
            <ShieldAlert color={C.sky} />
            <Text style={t.cuerpo}>{tr("No hay denuncias pendientes.")}</Text>
          </View>
        ) : (
          cola.map((d) => {
            const menor = d.motivo === "menor";
            // «Ver sus fotos» enseña todas las denunciadas, también la del grupo.
            const sinMirar = d.fotos_denunciadas && !!d.denunciado_id && !miradas.includes(d.id);
            return (
              <View key={d.id} style={[s.tarjeta, { gap: 8, borderColor: menor ? C.coral : C.line }]}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <Text style={{ fontFamily: F.display, fontSize: 17, color: C.text, flex: 1 }}>
                    {d.usuario ?? tr("Cuenta borrada")}
                  </Text>
                  <Etiqueta fondo={menor ? C.coralSoft : C.goldSoft} color={menor ? C.coral : C.goldDark}>
                    {etiquetaMotivo(d.motivo)}
                  </Etiqueta>
                </View>
                <Text style={t.dim}>
                  {new Date(d.creado_en).toLocaleString(localeApp(), { dateStyle: "short", timeStyle: "short" })}
                  {d.total_abiertas > 1 ? tr(" · {total_abiertas} denuncias abiertas contra esta cuenta", { total_abiertas: d.total_abiertas }) : ""}
                </Text>
                {d.fotos_ocultas ? <Text style={[t.ayuda, { color: C.coral }]}>{tr("Fotos ocultas hasta que decidas.")}</Text> : null}
                {d.fotos_faltan > 0 ? <Text style={t.ayuda}>{tr("Quitó o cambió alguna foto después de la denuncia.")}</Text> : null}
                {d.detalle ? <Text style={t.cuerpo}>{`«${d.detalle}»`}</Text> : null}
                {d.grupo_id && fotos[d.grupo_id] ? <FotoGrupo nombre={d.texto_denunciado ?? ""} uri={fotos[d.grupo_id]} lado={160} /> : d.con_foto ? <Text style={t.ayuda}>{tr("La foto denunciada ya no está o no se ha podido cargar.")}</Text> : null}
                {d.denunciado_id ? <FotosDenunciado key={recarga} id={d.denunciado_id} faltan={d.fotos_faltan > 0} alVer={() => setMiradas((m) => [...m, d.id])} /> : null}
                {d.texto_denunciado ? (
                  <View style={{ backgroundColor: C.cardSoft, borderRadius: 10, padding: 10, gap: 4 }}>
                    <Text style={t.etiqueta}>{d.grupo_id ? tr("GRUPO O MENSAJES DENUNCIADOS") : tr("MENSAJE DENUNCIADO")}</Text>
                    <Text style={t.cuerpo}>{d.texto_denunciado}</Text>
                    {d.pruebas.map((p, i) => (
                      <Text key={i} style={[t.cuerpo, { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 4 }]}>
                        {p}
                      </Text>
                    ))}
                  </View>
                ) : null}
                {sinMirar ? <Text style={t.ayuda}>{tr("Mira las fotos antes de decidir.")}</Text> : null}
                <Fila style={{ marginTop: 4 }}>
                  <Boton variante="oro" disabled={ocupado || !d.denunciado_id || sinMirar} onPress={() => decidir(d, "confirmada", true)}>
                    {tr("Ocultar perfil")}
                  </Boton>
                  <Boton variante="suave" disabled={ocupado || sinMirar} onPress={() => decidir(d, "confirmada", false)}>
                    {d.fotos_denunciadas ? tr("Quitar las fotos") : tr("Confirmar")}
                  </Boton>
                  <Boton variante="texto" disabled={ocupado || sinMirar} onPress={() => decidir(d, "descartada", false)}>
                    {tr("Descartar")}
                  </Boton>
                </Fila>
              </View>
            );
          })
        )}
        {correo !== null ? (
          <OpcionCard
            titulo={tr("Avisarme por correo")}
            descripcion={tr("Un correo cuando entre una denuncia o una reclamación, sin nombres ni detalles.")}
            active={correo}
            onPress={() => cambiarCorreo(!correo)}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Las fotos del perfil denunciado, solo si se piden. */
function FotosDenunciado({ id, faltan, alVer }: { id: string; faltan: boolean; alVer: () => void }) {
  const [fotos, setFotos] = useState<string[] | null>(null);
  const [cargando, setCargando] = useState(false);
  if (!supabase) return null;
  const sb = supabase;
  async function ver() {
    setCargando(true);
    const urls = await galeriaDe(sb, id);
    setFotos(urls ?? []);
    setCargando(false);
    // Si ya las quitó, no queda nada que mirar; si ha fallado la carga, hay que repetir.
    if (urls && (urls.length || faltan)) alVer();
  }
  if (!fotos?.length) {
    return (
      <View style={{ gap: 4 }}>
        {fotos ? <Text style={t.ayuda}>{tr("No tiene fotos o no se han podido cargar.")}</Text> : null}
        <Boton variante="texto" disabled={cargando} onPress={() => void ver()}>
          {tr("Ver sus fotos")}
        </Boton>
      </View>
    );
  }
  return (
    <Fila>
      {fotos.map((f, i) => (
        <Image key={f} source={{ uri: f }} accessibilityLabel={tr("Foto {n} del perfil denunciado", { n: i + 1 })} style={{ width: 130, height: 130, borderRadius: 12 }} />
      ))}
    </Fila>
  );
}
