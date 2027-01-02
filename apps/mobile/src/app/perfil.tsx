import {
  BUSCAS,
  C,
  GENERO_LABEL,
  IDIOMA_LABEL,
  MOTIVO_LABEL,
  PARADAS,
  PARADAS_LABEL,
  kmAlDia,
  kmDesde,
  RITMO_LABEL,
  RITMOS,
  URL_PRIVACIDAD,
  diasEstimados,
  formatFecha,
  rutaPorId,
  tr,
  IDIOMAS_APP,
} from "@compostela/core";
import { Redirect, router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Bell, Bike, ChevronLeft, ChevronRight, Footprints, Languages, Lock, LogOut, MapPin, Palette, Pencil, Settings, ShieldCheck, Sparkles, UserRound } from "lucide-react-native";
import { Image, Linking, Platform, Share, Text, View, Pressable } from "react-native";
import { AjusteBloqueo } from "@/components/AjusteBloqueo";
import { AjustesAvisos } from "@/components/AjustesAvisos";
import { MisDenuncias } from "@/components/MisDenuncias";
import { PaseDelCamino } from "@/components/PaseDelCamino";
import { VerificarPerfil } from "@/components/VerificarPerfil";
import { CampoDias } from "@/components/campos";
import { ConsejoInstalar } from "@/components/ConsejoInstalar";
import { Desplegable } from "@/components/Desplegable";
import { EditarFotos } from "@/components/EditarFotos";
import { SobreTi } from "@/components/SobreTi";
import { FechaSalida } from "@/components/FechaSalida";
import { ElegirApariencia } from "@/components/ElegirApariencia";
import { Pantalla } from "@/components/Pantalla";
import { Boton, Chip, Etiqueta, Fila, ICONO_PARADA, OpcionCard, s } from "@/components/ui";
import { F, t } from "@/lib/estilo";
import { avisar, confirmar } from "@/lib/dialogos";
import { useIdioma } from "@/lib/idioma";
import { usePerfil, usePerfilSeguro } from "@/lib/perfil-store";
import { denunciasPorRevisar, soyModerador } from "@/lib/moderacion-remoto";
import { exportarDatos } from "@/lib/perfil-remoto";
import { EnviarOpinion } from "@/components/EnviarOpinion";
import { supabase } from "@/lib/supabase";

/** Tu perfil: se abre con tu foto (arriba a la derecha) desde cualquier pestaña. */
export default function Perfil() {
  const { perfil } = usePerfil();
  if (!perfil) return <Redirect href="/" />;
  return <PerfilConDatos />;
}

function PerfilConDatos() {
  const { perfil, actualizar, elegirFiltroGenero, borrar, modo, cerrarSesion, sesion, errorGuardado, retirarSensible } =
    usePerfilSeguro();
  const ruta = rutaPorId(perfil.rutaId);
  const dias = diasEstimados(perfil.ritmo, kmDesde(ruta.id, perfil.etapa), perfil.modo);
  const [editando, setEditando] = useState(false);
  const { idioma, cambiarIdioma } = useIdioma();
  // Solo para moderadores (el servidor responde sobre ti, nunca sobre otros).
  const [modera, setModera] = useState(false);
  const [porRevisar, setPorRevisar] = useState(0);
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
  // Al volver de Moderación el número se pone al día.
  useFocusEffect(
    useCallback(() => {
      if (!supabase || !modera) return;
      denunciasPorRevisar(supabase).then(setPorRevisar).catch(() => {});
    }, [modera]),
  );

  function salir() {
    confirmar({
      titulo: tr("Cerrar sesión"),
      texto: tr("Tu perfil y tus conversaciones se quedan guardados. Para volver, entra con tu email."),
      boton: tr("Cerrar sesión"),
      alAceptar: () => cerrarSesion(),
    });
  }

  function rehacer() {
    confirmar({
      titulo: tr("Rehacer perfil"),
      texto: tr("Se borrará tu perfil de este móvil y volverás a la bienvenida."),
      boton: tr("Borrar"),
      alAceptar: () => borrar(),
    });
  }

  // Derecho de supresión (RGPD art. 17): borra cuenta, perfil, foto y consentimientos.
  function borrarCuentaEntera() {
    confirmar({
      titulo: tr("Borrar mi cuenta"),
      texto:
        tr("Se borrarán para siempre tu cuenta, tu perfil, tu foto y tus consentimientos. No se puede deshacer."),
      boton: tr("Borrar todo"),
      alAceptar: async () => {
        const r = await borrar();
        if (!r.ok) avisar(tr("No se ha podido borrar"), r.error);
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
        enlace.download = "yagora-mis-datos.json";
        enlace.click();
        // Revocar en el mismo instante cancela la descarga en Safari y Firefox.
        setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
      } else {
        await Share.share({ title: tr("Mis datos de Yagora"), message: json });
      }
    } catch {
      avisar(tr("No se han podido exportar"), tr("Comprueba tu conexión e inténtalo de nuevo."));
    }
  }

  return (
    <Pantalla>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/hoy"))}
        accessibilityRole="button"
        accessibilityLabel={tr("Volver")}
        style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, alignSelf: "flex-start", marginTop: -8 }}
      >
        <ChevronLeft size={18} color={C.sky} />
        <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.sky }}>{tr("Volver")}</Text>
      </Pressable>
      <ConsejoInstalar />
      <View style={{ gap: 28 }}>
        {errorGuardado ? (
          <View
            accessibilityRole="alert"
            style={{ backgroundColor: C.coralSoft, borderRadius: 16, padding: 12 }}
          >
            <Text style={[t.cuerpo, { color: C.coral, fontSize: 13 }]}>
              {tr("Tu último cambio no se ha guardado. {errorGuardado}", { errorGuardado })}
            </Text>
          </View>
        ) : null}

        {/* Cabecera con lo que rellenaste en la bienvenida. */}
        <View style={s.tarjeta}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            {perfil.foto ? (
              <Image
                source={{ uri: perfil.foto }}
                accessibilityLabel={tr("Foto de {usuario}", { usuario: perfil.usuario })}
                style={{ width: 68, height: 68, borderRadius: 34, borderWidth: 2, borderColor: C.gold }}
              />
            ) : (
              <View style={{ width: 68, height: 68, borderRadius: 34, borderWidth: 2, borderColor: C.line, backgroundColor: C.cardSoft }} />
            )}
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
                  <Text style={t.ayuda}>{tr("Sale el {fecha}", { fecha: formatFecha(perfil.fechaInicio) })}</Text>
                </View>
              ) : null}
            </View>
          </View>
          {perfil.descripcion ? (
            <Text style={[t.cuerpo, { fontSize: 13.5, marginTop: 12, lineHeight: 20 }]}>{perfil.descripcion}</Text>
          ) : null}
          <Boton variante="suave" icon={Pencil} onPress={() => setEditando(true)} style={{ marginTop: 12 }}>
            {tr("Añadir o quitar fotos")}
          </Boton>
          <Text style={[t.ayuda, { fontSize: 13, marginTop: 8 }]}>
            {tr("El nombre no se puede cambiar, para que siempre se sepa quién es quién. Si tiene un error, dínoslo en «Envíanos tu opinión».")}
          </Text>
          <Fila style={{ marginTop: 12 }}>
            <Etiqueta>{MOTIVO_LABEL[perfil.motivo]}</Etiqueta>
            {perfil.idiomas.map((i) => (
              <Etiqueta key={i}>{IDIOMA_LABEL[i]}</Etiqueta>
            ))}
          </Fila>
        </View>

        {modera && (
          <Boton variante="oro" icon={ShieldCheck} onPress={() => router.push("/moderacion")}>
            {porRevisar ? `${tr("Moderación")} (${porRevisar})` : tr("Moderación")}
          </Boton>
        )}

        <View style={{ gap: 12 }}>
          <Desplegable
            clave="viaje"
            icon={Footprints}
            titulo={tr("Mi viaje")}
            resumen={[perfil.modo === "pie" ? tr("A pie") : tr("Bicicleta"), RITMO_LABEL[perfil.ritmo], tr("{n} días", { n: perfil.dias })].join(" · ")}
          >
            <View>
              <Text style={t.etiqueta}>{tr("¿QUÉ BUSCAS?")}</Text>
              <Fila style={{ marginTop: 12 }}>
                {BUSCAS.map((b) => (
                  <Chip key={b.k} active={perfil.busca === b.k} onPress={() => actualizar((p) => ({ ...p, busca: b.k }))}>
                    {b.l}
                  </Chip>
                ))}
              </Fila>
            </View>

            <View>
              <Text style={t.etiqueta}>{tr("TU MODO")}</Text>
              <Fila style={{ marginTop: 12 }}>
                <Chip icon={Footprints} active={perfil.modo === "pie"} onPress={() => actualizar((p) => ({ ...p, modo: "pie" }))}>
                  {tr("A pie")}
                </Chip>
                <Chip icon={Bike} active={perfil.modo === "bici"} onPress={() => actualizar((p) => ({ ...p, modo: "bici" }))}>
                  {tr("Bicicleta")}
                </Chip>
              </Fila>
            </View>

            <View>
              <Text style={t.etiqueta}>{tr("TU RITMO")}</Text>
              <Fila style={{ marginTop: 12 }}>
                {RITMOS.map((r) => (
                  <Chip key={r} active={perfil.ritmo === r} onPress={() => actualizar((p) => ({ ...p, ritmo: r }))}>
                    {RITMO_LABEL[r]}
                  </Chip>
                ))}
              </Fila>
              <Text style={[t.ayuda, { fontSize: 13, marginTop: 10 }]}>
                {tr("~{km} km/día · harías tu Camino en", { km: kmAlDia(perfil.ritmo, perfil.modo) })}{" "}
                <Text style={{ color: C.goldDark, fontFamily: F.heavy }}>{tr("{n} días", { n: dias })}</Text>
              </Text>
            </View>

            <View>
              <Text style={t.etiqueta}>{tr("TUS PARADAS FAVORITAS")}</Text>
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
              <Text style={t.etiqueta}>{tr("CUÁNDO SALES")}</Text>
              <View style={{ marginTop: 8 }}>
                <FechaSalida valor={perfil.fechaInicio} onCambio={(v) => actualizar((p) => ({ ...p, fechaInicio: v }))} />
              </View>
            </View>

            <View>
              <Text style={t.etiqueta}>{tr("DÍAS DISPONIBLES")}</Text>
              <View style={{ marginTop: 8 }}>
                <CampoDias
                  valor={perfil.dias}
                  sugerido={dias}
                  onCambio={(n) => actualizar((p) => ({ ...p, dias: n }))}
                />
              </View>
            </View>
            <Boton variante="suave" iconDerecha={ChevronRight} onPress={() => router.navigate("/ruta")}>
              {tr("Ver mi ruta")}
            </Boton>
          </Desplegable>

          <Desplegable clave="sobre-ti" icon={UserRound} titulo={tr("Sobre ti")} resumen={tr("Descripción, idiomas y cómo caminas")}>
            <SobreTi />
          </Desplegable>

          <Desplegable clave="idioma" icon={Languages} titulo={tr("Idioma de la app")} resumen={IDIOMAS_APP.find((i) => i.k === idioma)?.nombre}>
            <Fila>
              {IDIOMAS_APP.map((i) => (
                <Chip key={i.k} active={idioma === i.k} onPress={() => cambiarIdioma(i.k)}>
                  {i.nombre}
                </Chip>
              ))}
            </Fila>
          </Desplegable>

          <Desplegable clave="colores" icon={Palette} titulo={tr("Colores de la app")} resumen={tr("Claro u oscuro")}>
            <ElegirApariencia />
          </Desplegable>

          {modo === "servidor" && (
            <>
              <Desplegable clave="avisos" icon={Bell} titulo={tr("Avisos")} resumen={tr("Mensajes, grupos y conexiones")}>
                <AjustesAvisos />
              </Desplegable>

              <Desplegable clave="privacidad" icon={Lock} titulo={tr("Privacidad y seguridad")} resumen={tr("Quién te ve y qué saben de ti")}>
                <View style={{ gap: 8 }}>
                  <OpcionCard
                    titulo={tr("Mostrar mi perfil en Descubre")}
                    descripcion={
                      perfil.visible
                        ? tr("Otros peregrinos pueden encontrarte. Desmárcalo para desaparecer al instante.")
                        : tr("Estás oculto: nadie te ve en Descubre, y tú tampoco puedes ver a los demás.")
                    }
                    active={perfil.visible}
                    onPress={() => actualizar((p) => ({ ...p, visible: !p.visible }))}
                  />
                  {perfil.genero === "mujer" && (
                    <OpcionCard
                      titulo={tr("Solo mujeres")}
                      descripcion={
                        perfil.soloMujeres
                          ? tr("Solo te ven y solo ves a mujeres: en Descubre, chats, fotos y grupos. Si tenías conexiones con hombres, dejaréis de veros.")
                          : tr("Actívalo si prefieres ver y que te vean solo mujeres. Se basa en el género que declara cada persona: si ves un perfil falso, denúncialo. Si alguien te molesta, denúncialo antes de activarlo, porque dejaréis de veros.")
                      }
                      active={perfil.soloMujeres}
                      onPress={() => actualizar((p) => ({ ...p, soloMujeres: !p.soloMujeres }))}
                    />
                  )}
                  {(perfil.genero === "mujer" || perfil.genero === "hombre") && (
                    <OpcionCard
                      titulo={tr("Salir al buscar por hombre o mujer")}
                      descripcion={
                        perfil.enFiltroGenero
                          ? tr("Quien filtre por tu género en Descubre puede encontrarte, y así sabrá cuál es.")
                          : tr("No sales cuando alguien filtra por hombre o mujer. En Descubre sigues saliendo como siempre.")
                      }
                      active={perfil.enFiltroGenero === true}
                      onPress={async () => {
                        const r = await elegirFiltroGenero(perfil.enFiltroGenero !== true);
                        if (!r.ok) avisar(tr("No se ha podido guardar"), r.error);
                      }}
                    />
                  )}
                  <OpcionCard
                    titulo={tr("Confirmaciones de lectura")}
                    descripcion={
                      perfil.confirmarLectura
                        ? tr("Tus conexiones ven cuándo has leído sus mensajes, y tú los suyos.")
                        : tr("Nadie ve cuándo lees, y tú tampoco lo ves de los demás.")
                    }
                    active={perfil.confirmarLectura}
                    onPress={() => actualizar((p) => ({ ...p, confirmarLectura: !p.confirmarLectura }))}
                  />
                  <AjusteBloqueo />
                  <MisDenuncias />
                  {perfil.motivo === "espiritual" && (
                    <Boton
                      variante="texto"
                      onPress={() =>
                        confirmar({
                          titulo: tr("Retirar consentimiento"),
                          texto: tr("Se borrará tu motivo religioso o espiritual de nuestros servidores."),
                          boton: tr("Retirar"),
                          alAceptar: async () => {
                            const r = await retirarSensible();
                            if (!r.ok) avisar(tr("No se ha podido retirar"), r.error);
                          },
                        })
                      }
                    >
                      {tr("Retirar mi consentimiento sobre el motivo religioso")}
                    </Boton>
                  )}
                </View>
              </Desplegable>

              <Desplegable clave="pase" icon={Sparkles} titulo={tr("Pase del Camino")} resumen={tr("Sin conexión, traducir y más")}>
                <PaseDelCamino />
              </Desplegable>

              <Desplegable clave="cuenta" icon={Settings} titulo={tr("Tu cuenta")} resumen={sesion?.user.email}>
                <View style={{ gap: 4 }}>
                  <Text style={[t.ayuda, { marginBottom: 4 }]}>{sesion?.user.email}</Text>
                  <Boton variante="suave" onPress={descargarDatos}>
                    {tr("Descargar mis datos")}
                  </Boton>
                  <Boton variante="texto" onPress={() => Linking.openURL(URL_PRIVACIDAD).catch(() => {})}>
                    {tr("Privacidad y términos")}
                  </Boton>
                  <Boton variante="suave" icon={LogOut} onPress={salir}>
                    {tr("Cerrar sesión")}
                  </Boton>
                  <Boton variante="texto" onPress={borrarCuentaEntera}>
                    {tr("Borrar mi cuenta")}
                  </Boton>
                </View>
              </Desplegable>
            </>
          )}
        </View>

        {modo === "local" ? (
          <Boton variante="texto" onPress={rehacer}>
            {tr("Rehacer mi perfil desde cero")}
          </Boton>
        ) : (
          <View style={{ gap: 12 }}>
            <VerificarPerfil />
            <EnviarOpinion />
          </View>
        )}
      </View>
      {editando && <EditarFotos visible onCerrar={() => setEditando(false)} />}
    </Pantalla>
  );
}
