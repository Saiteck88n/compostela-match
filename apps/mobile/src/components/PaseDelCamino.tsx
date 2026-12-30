import { C, tr } from "@compostela/core";
import { CloudOff, Download, Handshake, Home, Languages, NotebookPen, PartyPopper, RotateCcw, Route, Sparkles, type LucideIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { avisar, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { usePlan } from "@/lib/plan";
import { traductorDisponible } from "@/lib/traducir";
import {
  activarSinConexion,
  desactivarSinConexion,
  ficherosGuardados,
  sinConexionActivo,
  sinConexionDisponible,
} from "@/lib/sin-conexion";
import { Boton, s } from "./ui";

/** Funciones del Pase: la primera ya funciona; el resto, en camino. */
const PROXIMAMENTE: { icono: LucideIcon; texto: () => string }[] = [
  { icono: NotebookPen, texto: () => tr("«Mi Camino»: la gente con la que caminaste, etapa a etapa") },
  { icono: Home, texto: () => tr("Compartir mi Camino con casa") },
  { icono: Route, texto: () => tr("Planificador: tengo N días, ¿desde dónde salgo?") },
];

/** Lo que ya funciona en Descubre. */
const EN_DESCUBRE: { icono: LucideIcon; texto: () => string }[] = [
  { icono: PartyPopper, texto: () => tr("«Quieren caminar contigo»: abre los globos y mira quién te ha elegido, también si antes pasaste") },
  { icono: Handshake, texto: () => tr("Elegir a toda la gente que quieras") },
  { icono: RotateCcw, texto: () => tr("Volver a ver a quien pasaste") },
];

/** Perfil → «Pase del Camino» (Premium): de momento, el modo sin conexión. */
export function PaseDelCamino() {
  const plan = usePlan();
  const [activo, setActivo] = useState(sinConexionActivo);
  const [ficheros, setFicheros] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const disponible = sinConexionDisponible();

  useEffect(() => {
    if (activo) ficherosGuardados().then(setFicheros).catch(() => {});
  }, [activo]);

  if (!plan) return null;

  async function activar() {
    setOcupado(true);
    try {
      const n = await activarSinConexion();
      setFicheros(n);
      setActivo(true);
      avisar(
        tr("Listo para ir sin cobertura"),
        tr("Abre la app al menos una vez con conexión cada día para tener al día tu etapa, tu credencial y tus quedadas."),
      );
    } catch {
      avisar(tr("No se ha podido descargar"), tr("Comprueba tu conexión e inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  function desactivar() {
    confirmar({
      titulo: tr("¿Quitar el modo sin conexión?"),
      texto: tr("Se borra la copia de la app y de tus datos de este dispositivo."),
      boton: tr("Quitar"),
      alAceptar: async () => {
        await desactivarSinConexion();
        setActivo(false);
        setFicheros(0);
      },
    });
  }

  return (
    <View style={{ gap: 8 }}>
      {plan.beta && (
        <Text style={t.ayuda}>
          {tr("Gratis mientras dure la beta. Más adelante será una suscripción; lo esencial (conocer gente, chatear, grupos y seguridad) seguirá siendo gratis.")}
        </Text>
      )}
      {!plan.premium && (
        <Text style={t.ayuda}>{tr("Las funciones del Pase del Camino aún no están a la venta.")}</Text>
      )}

      <View style={{ gap: 4, marginTop: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <CloudOff size={16} color={C.sky} />
          <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.text }}>{tr("Modo sin conexión")}</Text>
        </View>
        <Text style={t.ayuda}>
          {tr("Para la Meseta, O Cebreiro y los tramos sin cobertura: la app abre sin red y ves tu etapa, la ruta, la Guía, tu credencial y tus quedadas. Se guarda solo en este dispositivo.")}
        </Text>
        {!disponible ? (
          <Text style={t.ayuda}>{tr("Este navegador no lo permite. Prueba con Chrome o Safari actualizados.")}</Text>
        ) : !plan.premium ? null : activo ? (
          <>
            <Text style={[t.ayuda, { color: C.sky }]}>
              {tr("Activado en este dispositivo ({n} archivos).", { n: ficheros })}
            </Text>
            <Boton variante="texto" onPress={desactivar}>
              {tr("Quitar el modo sin conexión")}
            </Boton>
          </>
        ) : (
          <Boton icon={Download} onPress={activar} disabled={ocupado}>
            {ocupado ? tr("Descargando…") : tr("Activar en este dispositivo")}
          </Boton>
        )}
        <Text style={[t.ayuda, { fontSize: 12 }]}>
          {tr("El mapa necesita conexión para el fondo; sin red verás solo la línea de la ruta.")}
        </Text>
      </View>

      <View style={{ gap: 4, marginTop: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Languages size={16} color={C.sky} />
          <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.text }}>{tr("Traducir mensajes del chat")}</Text>
        </View>
        <Text style={t.ayuda}>
          {tr("Deja pulsado un mensaje y toca «Traducir». Se traduce en este dispositivo: el texto no se envía a nadie.")}
        </Text>
        {!traductorDisponible() && (
          <Text style={[t.ayuda, { fontSize: 12 }]}>
            {tr("Este dispositivo aún no puede traducir. De momento funciona en Chrome y Edge.")}
          </Text>
        )}
      </View>

      <View style={{ gap: 4, marginTop: 4 }}>
        <Text style={t.etiqueta}>{tr("EN DESCUBRE")}</Text>
        {EN_DESCUBRE.map(({ icono: Icono, texto }) => (
          <View key={texto()} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icono size={15} color={C.sky} />
            <Text style={[t.ayuda, { flex: 1 }]}>{texto()}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: 4, marginTop: 4 }}>
        <Text style={t.etiqueta}>{tr("PRÓXIMAMENTE")}</Text>
        {PROXIMAMENTE.map(({ icono: Icono, texto }) => (
          <View key={texto()} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icono size={15} color={C.textDim} />
            <Text style={[t.ayuda, { flex: 1 }]}>{texto()}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
