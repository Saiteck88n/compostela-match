import {
  BUSCAS,
  C,
  DIAS_MAX,
  DIAS_MIN,
  GENERO_LABEL,
  IDIOMA_LABEL,
  MOTIVO_LABEL,
  PARADAS,
  PARADAS_LABEL,
  RITMO_KMDIA,
  RITMO_LABEL,
  RITMOS,
  URL_PRIVACIDAD,
  diasEstimados,
  formatFecha,
  rutaPorId,
} from "@compostela/core";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Bike, ChevronRight, Footprints, LogOut, MapPin, Pencil } from "lucide-react-native";
import { Image, Linking, Platform, Share, Text, View } from "react-native";
import { CampoDias } from "@/components/campos";
import { ConsejoInstalar } from "@/components/ConsejoInstalar";
import { EditarIdentidad } from "@/components/EditarIdentidad";
import { FechaSalida } from "@/components/FechaSalida";
import { Pantalla } from "@/components/Pantalla";
import { Boton, Chip, Etiqueta, Fila, ICONO_PARADA, OpcionCard, s } from "@/components/ui";
import { F, t } from "@/lib/estilo";
import { avisar, confirmar } from "@/lib/dialogos";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { soyModerador } from "@/lib/moderacion-remoto";
import { exportarDatos } from "@/lib/perfil-remoto";
import { supabase } from "@/lib/supabase";

export default function PerfilTab() {
  const { perfil, actualizar, borrar, modo, cerrarSesion, sesion, errorGuardado, retirarSensible } =
    usePerfilSeguro();
  const ruta = rutaPorId(perfil.rutaId);
  const dias = diasEstimados(perfil.ritmo, ruta.km);
  const [editando, setEditando] = useState(false);
  // Solo para moderadores (el servidor responde sobre ti, nunca sobre otros).
  const [modera, setModera] = useState(false);
  useEffect(() => {
    if (!supabase || !sesion) return;
    let vivo = true;
    soyModerador(supabase)
      .then((m) => vivo && setModera(m))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [sesion]);

  function salir() {
    confirmar({
      titulo: "Cerrar sesión",
      texto: "Tu perfil y tus conversaciones se quedan guardados. Para volver, entra con tu email.",
      boton: "Cerrar sesión",
      alAceptar: () => cerrarSesion(),
    });
  }

  function rehacer() {
    confirmar({
      titulo: "Rehacer perfil",
      texto: "Se borrará tu perfil de este móvil y volverás a la bienvenida.",
      boton: "Borrar",
      alAceptar: () => borrar(),
    });
  }

  // Derecho de supresión (RGPD art. 17): borra cuenta, perfil, foto y consentimientos.
  function borrarCuentaEntera() {
    confirmar({
      titulo: "Borrar mi cuenta",
      texto:
        "Se borrarán para siempre tu cuenta, tu perfil, tu foto y tus consentimientos. No se puede deshacer.",
      boton: "Borrar todo",
      alAceptar: async () => {
        const r = await borrar();
        if (!r.ok) avisar("No se ha podido borrar", r.error);
      },
    });
  }

  // Derecho de acceso y portabilidad (RGPD art. 15 y 20).
  async function descargarDatos() {
    if (!supabase) return;
    try {
      const json = await exportarDatos(supabase);
      if (Platform.OS === "web") {
        // En el navegador: descarga directa de un fichero .json.
        const enlace = document.createElement("a");
        enlace.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
        enlace.download = "compostela-match-mis-datos.json";
        enlace.click();
        // Revocar en el mismo instante cancela la descarga en Safari y Firefox.
        setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
      } else {
        await Share.share({ title: "Mis datos de Compostela Match", message: json });
      }
    } catch {
      avisar("No se han podido exportar", "Comprueba tu conexión e inténtalo de nuevo.");
    }
  }

  return (
    <Pantalla>
      <ConsejoInstalar />
      <View style={{ gap: 28 }}>
        {errorGuardado ? (
          <View
            accessibilityRole="alert"
            style={{ backgroundColor: C.coralSoft, borderRadius: 16, padding: 12 }}
          >
            <Text style={[t.cuerpo, { color: C.coral, fontSize: 13 }]}>
              Tu último cambio no se ha guardado. {errorGuardado}
            </Text>
          </View>
        ) : null}

        {/* Cabecera con lo que rellenaste en la bienvenida. */}
        <View style={s.tarjeta}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <Image
              source={{ uri: perfil.foto }}
              accessibilityLabel={`Foto de ${perfil.usuario}`}
              style={{ width: 68, height: 68, borderRadius: 34, borderWidth: 2, borderColor: C.gold }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.display, fontSize: 20, color: C.text }}>
                {perfil.usuario}, {perfil.edad}
              </Text>
              <Text style={t.ayuda}>
                {GENERO_LABEL[perfil.genero]}
                {perfil.origen ? ` · ${perfil.origen}` : ""}
              </Text>
              {perfil.fechaInicio ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                  <MapPin size={12} color={C.textDim} />
                  <Text style={t.ayuda}>Sale el {formatFecha(perfil.fechaInicio)}</Text>
                </View>
              ) : null}
            </View>
          </View>
          <Text style={[t.cuerpo, { fontSize: 13.5, marginTop: 12, lineHeight: 20 }]}>{perfil.descripcion}</Text>
          <Boton variante="suave" icon={Pencil} onPress={() => setEditando(true)} style={{ marginTop: 12 }}>
            Cambiar nombre o foto
          </Boton>
          <Fila style={{ marginTop: 12 }}>
            <Etiqueta>{MOTIVO_LABEL[perfil.motivo]}</Etiqueta>
            {perfil.idiomas.map((i) => (
              <Etiqueta key={i}>{IDIOMA_LABEL[i]}</Etiqueta>
            ))}
          </Fila>
        </View>

        <View>
          <Text style={t.etiqueta}>¿QUÉ BUSCAS?</Text>
          <Fila style={{ marginTop: 12 }}>
            {BUSCAS.map((b) => (
              <Chip key={b.k} active={perfil.busca === b.k} onPress={() => actualizar((p) => ({ ...p, busca: b.k }))}>
                {b.l}
              </Chip>
            ))}
          </Fila>
        </View>

        <View>
          <Text style={t.etiqueta}>TU MODO</Text>
          <Fila style={{ marginTop: 12 }}>
            <Chip icon={Footprints} active={perfil.modo === "pie"} onPress={() => actualizar((p) => ({ ...p, modo: "pie" }))}>
              A pie
            </Chip>
            <Chip icon={Bike} active={perfil.modo === "bici"} onPress={() => actualizar((p) => ({ ...p, modo: "bici" }))}>
              Bicicleta
            </Chip>
          </Fila>
        </View>

        <View>
          <Text style={t.etiqueta}>TU RITMO</Text>
          <Fila style={{ marginTop: 12 }}>
            {RITMOS.map((r) => (
              <Chip key={r} active={perfil.ritmo === r} onPress={() => actualizar((p) => ({ ...p, ritmo: r }))}>
                {RITMO_LABEL[r]}
              </Chip>
            ))}
          </Fila>
          <Text style={[t.ayuda, { fontSize: 13, marginTop: 10 }]}>
            ~{RITMO_KMDIA[perfil.ritmo]} km/día · terminarías la ruta en{" "}
            <Text style={{ color: C.goldDark, fontFamily: F.heavy }}>{dias} días</Text>
          </Text>
        </View>

        <View>
          <Text style={t.etiqueta}>TUS PARADAS FAVORITAS</Text>
          <Fila style={{ marginTop: 12 }}>
            {PARADAS.map((k) => (
              <Chip
                key={k}
                icon={ICONO_PARADA[k]}
                active={perfil.paradas.includes(k)}
                onPress={() =>
                  actualizar((p) => ({
                    ...p,
                    paradas: p.paradas.includes(k) ? p.paradas.filter((x) => x !== k) : [...p.paradas, k],
                  }))
                }
              >
                {PARADAS_LABEL[k]}
              </Chip>
            ))}
          </Fila>
        </View>

        <View>
          <Text style={t.etiqueta}>CUÁNDO SALES</Text>
          <View style={{ marginTop: 8 }}>
            <FechaSalida valor={perfil.fechaInicio} onCambio={(v) => actualizar((p) => ({ ...p, fechaInicio: v }))} />
          </View>
        </View>

        <View>
          <Text style={t.etiqueta}>DÍAS DISPONIBLES</Text>
          <View style={{ marginTop: 8 }}>
            <CampoDias
              valor={perfil.dias}
              min={DIAS_MIN}
              max={DIAS_MAX}
              onCambio={(n) => actualizar((p) => ({ ...p, dias: n }))}
            />
          </View>
        </View>

        <View style={{ gap: 4 }}>
          <Boton iconDerecha={ChevronRight} onPress={() => router.navigate("/ruta")}>
            Ver mi ruta
          </Boton>
          {modo === "local" ? (
            <Boton variante="texto" onPress={rehacer}>
              Rehacer mi perfil desde cero
            </Boton>
          ) : (
            <View style={[s.tarjeta, { gap: 4, marginTop: 12 }]}>
              <Text style={t.etiqueta}>TU CUENTA</Text>
              <OpcionCard
                titulo="Mostrar mi perfil en Descubre"
                descripcion={
                  perfil.visible
                    ? "Otros peregrinos pueden encontrarte. Desmárcalo para desaparecer al instante."
                    : "Estás oculto: nadie te ve en Descubre, y tú tampoco puedes ver a los demás."
                }
                active={perfil.visible}
                onPress={() => actualizar((p) => ({ ...p, visible: !p.visible }))}
              />
              <OpcionCard
                titulo="Confirmaciones de lectura"
                descripcion={
                  perfil.confirmarLectura
                    ? "Tus conexiones ven cuándo has leído sus mensajes, y tú los suyos."
                    : "Nadie ve cuándo lees, y tú tampoco lo ves de los demás."
                }
                active={perfil.confirmarLectura}
                onPress={() => actualizar((p) => ({ ...p, confirmarLectura: !p.confirmarLectura }))}
              />
              {perfil.motivo === "espiritual" && (
                <Boton
                  variante="texto"
                  onPress={() =>
                    confirmar({
                      titulo: "Retirar consentimiento",
                      texto: "Se borrará tu motivo religioso o espiritual de nuestros servidores.",
                      boton: "Retirar",
                      alAceptar: async () => {
                        const r = await retirarSensible();
                        if (!r.ok) avisar("No se ha podido retirar", r.error);
                      },
                    })
                  }
                >
                  Retirar mi consentimiento sobre el motivo religioso
                </Boton>
              )}
              <Text style={[t.ayuda, { marginBottom: 4 }]}>{sesion?.user.email}</Text>
              {modera && (
                <Boton variante="oscuro" onPress={() => router.push("/moderacion")}>
                  Moderación
                </Boton>
              )}
              <Boton variante="suave" onPress={descargarDatos}>
                Descargar mis datos
              </Boton>
              <Boton variante="texto" onPress={() => Linking.openURL(URL_PRIVACIDAD).catch(() => {})}>
                Privacidad y términos
              </Boton>
              <Boton variante="suave" icon={LogOut} onPress={salir}>
                Cerrar sesión
              </Boton>
              <Boton variante="texto" onPress={borrarCuentaEntera}>
                Borrar mi cuenta
              </Boton>
            </View>
          )}
        </View>
      </View>
      {editando && <EditarIdentidad visible onCerrar={() => setEditando(false)} />}
    </Pantalla>
  );
}
