import { C, formatFecha, rutaYSalida, tr } from "@compostela/core";
import { Redirect, router } from "expo-router";
import { Users } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Pantalla } from "@/components/Pantalla";
import { Boton, s } from "@/components/ui";
import { F, t } from "@/lib/estilo";
import { ErrorGrupo, grupoPorInvitacion, unirseConInvitacion, type GrupoInvitacion } from "@/lib/grupos-remoto";
import { codigoDelEnlace, guardarInvitacion, olvidarInvitacion, useInvitacionPendiente } from "@/lib/invitacion-pendiente";
import { usePerfil } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";

/** /invitacion#c=… : unirse a un grupo con el enlace que te han pasado. */
export default function Invitacion() {
  const { cargando, sesion, perfil } = usePerfil();
  // Se guarda nada más abrir: si aún no has entrado, se abre al terminar.
  const [deEnlace] = useState(() => {
    const c = codigoDelEnlace();
    if (c) guardarInvitacion(c);
    return c;
  });
  // En la app nativa el enlace se lee un instante después de abrirse.
  const pendiente = useInvitacionPendiente();
  const codigo = deEnlace ?? pendiente.codigo;
  const [grupo, setGrupo] = useState<GrupoInvitacion | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const listo = !cargando && !!sesion && !!perfil && !!supabase;

  useEffect(() => {
    if (!listo || !codigo) return;
    let vivo = true;
    grupoPorInvitacion(supabase!, codigo)
      .then((g) => vivo && setGrupo(g))
      .catch((e) => vivo && (setGrupo(null), setError(e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."))));
    return () => {
      vivo = false;
    };
  }, [listo, codigo]);

  if (cargando || (!codigo && !pendiente.listo)) return null;
  if (!codigo) return <Redirect href="/" />;
  if (!sesion || !perfil) return <Redirect href="/" />;

  async function unirme() {
    if (!codigo) return;
    setOcupado(true);
    try {
      const id = await unirseConInvitacion(supabase!, codigo);
      olvidarInvitacion();
      router.replace(`/grupo/${id}`);
    } catch (e) {
      setError(e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  function salir() {
    olvidarInvitacion();
    router.replace("/chats?ver=grupos");
  }

  return (
    <Pantalla>
      <Text style={[t.titulo, { marginBottom: 14 }]}>{tr("Invitación a un grupo")}</Text>
      {grupo === undefined && !error ? (
        <Text style={t.ayuda}>{tr("Cargando…")}</Text>
      ) : grupo ? (
        <View style={[s.tarjeta, { gap: 10 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Users size={20} color={C.sky} />
            <Text style={{ fontFamily: F.display, fontSize: 19, color: C.text, flex: 1 }}>{grupo.nombre}</Text>
          </View>
          <Text style={t.cuerpo}>
            {tr("{organiza} te invita a su grupo · {ruta}", { organiza: grupo.organiza, ruta: rutaYSalida(grupo.ruta_id, grupo.etapa_inicio) })}
          </Text>
          {grupo.fecha_inicio ? (
            <Text style={t.ayuda}>
              {tr("Salida el {fecha} · {dias} días", { fecha: formatFecha(grupo.fecha_inicio), dias: grupo.dias })}
            </Text>
          ) : null}
          {grupo.descripcion ? <Text style={t.ayuda}>{grupo.descripcion}</Text> : null}
          <Text style={t.ayuda}>
            {tr("{ocupadas} de {plazas} plazas", { ocupadas: grupo.ocupadas, plazas: grupo.plazas })}
          </Text>
          {error ? <Text style={[t.ayuda, { color: C.coral }]}>{error}</Text> : null}
          {grupo.ya_dentro ? (
            <Boton onPress={() => (olvidarInvitacion(), router.replace(`/grupo/${grupo.id}`))}>{tr("Ya estás dentro: abrir el chat")}</Boton>
          ) : (
            <Boton variante="oro" onPress={unirme} disabled={ocupado || grupo.ocupadas >= grupo.plazas}>
              {grupo.ocupadas >= grupo.plazas ? tr("El grupo está completo.") : tr("Unirme al grupo")}
            </Boton>
          )}
          <Text style={[t.ayuda, { fontSize: 12 }]}>
            {tr("Al unirte, el resto del grupo verá tu nombre y tu foto y podréis escribiros en el chat del grupo.")}
          </Text>
          <Boton variante="texto" onPress={salir}>
            {tr("Ahora no")}
          </Boton>
        </View>
      ) : (
        <View style={[s.tarjeta, { gap: 10 }]}>
          <Text style={t.cuerpo}>{error || tr("Esta invitación ya no vale. Pide un enlace nuevo a quien organiza.")}</Text>
          <Boton onPress={salir}>{tr("Ver grupos")}</Boton>
        </View>
      )}
    </Pantalla>
  );
}
