import { tr } from "@compostela/core";
import { Bell, BellOff } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Boton, OpcionCard, s } from "@/components/ui";
import {
  activarAvisos,
  actualizarIdiomaAvisos,
  desactivarAvisos,
  estadoAvisos,
  type EstadoAvisos,
} from "@/lib/avisos-push";
import { avisar } from "@/lib/dialogos";
import { t } from "@/lib/estilo";
import { useIdioma } from "@/lib/idioma";
import { recordarAvisos } from "@/lib/ofrecer-avisos";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";

/** Perfil → Avisos: activar las notificaciones en este móvil y elegir cuáles. */
export function AjustesAvisos() {
  const { perfil, actualizar } = usePerfilSeguro();
  const { idioma } = useIdioma();
  const [estado, setEstado] = useState<EstadoAvisos | "sin-conexion" | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let vivo = true;
    estadoAvisos(supabase)
      .then((e) => vivo && setEstado(e))
      .catch(() => vivo && setEstado("sin-conexion"));
    return () => {
      vivo = false;
    };
  }, []);

  // Si cambia el idioma de la app, los avisos llegan en el nuevo.
  useEffect(() => {
    if (supabase && estado === "activos") actualizarIdiomaAvisos(supabase);
  }, [idioma, estado]);

  if (!supabase || estado === null) return null;
  const sb = supabase;

  async function cambiar(activar: boolean) {
    setOcupado(true);
    try {
      const nuevo = activar ? await activarAvisos(sb) : await desactivarAvisos(sb);
      setEstado(nuevo);
      if (!activar || nuevo === "activos") await recordarAvisos(activar);
    } catch {
      avisar(
        tr("No se han podido activar los avisos"),
        tr("Comprueba tu conexión e inténtalo de nuevo."),
      );
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View style={[s.tarjeta, { gap: 6 }]}>
      <Text style={t.etiqueta}>{tr("AVISOS")}</Text>
      {estado === "sin-conexion" && <Text style={t.ayuda}>{tr("Comprueba tu conexión e inténtalo de nuevo.")}</Text>}
      {estado === "no-disponible" && (
        <Text style={t.ayuda}>
          {tr(
            "Este navegador no permite avisos. Prueba con Chrome o instala la app.",
          )}
        </Text>
      )}
      {estado === "instalar-primero" && (
        <Text style={t.ayuda}>
          {tr(
            "En iPhone, los avisos solo funcionan con la app en la pantalla de inicio: toca Compartir y «Añadir a pantalla de inicio», y ábrela desde ahí.",
          )}
        </Text>
      )}
      {estado === "bloqueados" && (
        <Text style={t.ayuda}>
          {tr(
            "Has bloqueado los avisos para esta app. Puedes permitirlos en los ajustes del navegador o del móvil.",
          )}
        </Text>
      )}
      {estado === "inactivos" && (
        <>
          <Text style={t.ayuda}>
            {tr(
              "Te avisamos de mensajes nuevos, peticiones de grupo y conexiones, aunque tengas la app cerrada. Nunca mostramos el texto de los mensajes.",
            )}
          </Text>
          <Boton icon={Bell} onPress={() => cambiar(true)} disabled={ocupado}>
            {tr("Activar avisos en este móvil")}
          </Boton>
        </>
      )}
      {estado === "activos" && (
        <>
          <Text style={t.ayuda}>
            {tr("Avisos activados en este móvil. Elige cuáles quieres:")}
          </Text>
          <OpcionCard
            titulo={tr("Mensajes")}
            descripcion={tr("De tus conexiones y de tus grupos")}
            active={perfil.avisoMensajes}
            onPress={() =>
              actualizar((p) => ({ ...p, avisoMensajes: !p.avisoMensajes }))
            }
          />
          <OpcionCard
            titulo={tr("Grupos")}
            descripcion={tr("Peticiones de plaza y cuando te aceptan")}
            active={perfil.avisoGrupos}
            onPress={() =>
              actualizar((p) => ({ ...p, avisoGrupos: !p.avisoGrupos }))
            }
          />
          <OpcionCard
            titulo={tr("Conexiones")}
            descripcion={tr("Cuando alguien también quiere caminar contigo")}
            active={perfil.avisoConexiones}
            onPress={() =>
              actualizar((p) => ({ ...p, avisoConexiones: !p.avisoConexiones }))
            }
          />
          <OpcionCard
            titulo={tr("Tu etapa")}
            descripcion={tr("Cuando alguien más camina hoy tu etapa (como mucho uno al día, sin nombres)")}
            active={perfil.avisoActividad}
            onPress={() =>
              actualizar((p) => ({ ...p, avisoActividad: !p.avisoActividad }))
            }
          />
          <Boton
            variante="texto"
            icon={BellOff}
            onPress={() => cambiar(false)}
            disabled={ocupado}
          >
            {tr("Desactivar avisos en este móvil")}
          </Boton>
        </>
      )}
    </View>
  );
}
