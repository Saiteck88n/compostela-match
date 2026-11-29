import {
  AVATARES,
  C,
  NUEVO_GRUPO_VACIO,
  RITMO_LABEL,
  formatFecha,
  grupoValido,
  rutaPorId,
  type Grupo,
  type NuevoGrupo,
  tr,
  textoPlazas,
} from "@compostela/core";
import { Calendar, Plus, Users } from "lucide-react-native";
import { useState } from "react";
import { Text, View } from "react-native";
import { FormGrupo } from "@/components/FormGrupo";
import { GruposServidor } from "@/components/GruposServidor";
import { Pantalla } from "@/components/Pantalla";
import { Boton, ModoIcon, s } from "@/components/ui";
import { F, t } from "@/lib/estilo";
import { usePerfil, usePerfilSeguro } from "@/lib/perfil-store";

export default function GruposTab() {
  const { modo } = usePerfil();
  return modo === "servidor" ? <GruposServidor /> : <GruposDemo />;
}

/** Sin servidor: los grupos solo viven en este dispositivo. */
function GruposDemo() {
  const { perfil } = usePerfilSeguro();
  const [misGrupos, setMisGrupos] = useState<Grupo[]>([]);
  const [creando, setCreando] = useState(false);
  const [nuevo, setNuevo] = useState<NuevoGrupo>(NUEVO_GRUPO_VACIO);

  function crear() {
    if (!grupoValido(nuevo)) return;
    const grupo: Grupo = {
      id: Date.now(),
      nombre: nuevo.nombre.trim(),
      descripcion: nuevo.descripcion.trim(),
      modo: nuevo.modo,
      ritmo: nuevo.ritmo,
      fecha: nuevo.fecha,
      plazasTotal: nuevo.plazas,
      plazasOcupadas: 1, // el organizador ya ocupa una plaza
      // El grupo hereda la ruta del organizador: no se mezclan rutas.
      rutaId: perfil.rutaId,
      etapa: perfil.etapa,
      miembros: [AVATARES[0]],
    };
    setMisGrupos((g) => [grupo, ...g]);
    setNuevo(NUEVO_GRUPO_VACIO);
    setCreando(false);
  }

  return (
    <Pantalla>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <View>
          <Text style={t.etiqueta}>{tr("GRUPOS")}</Text>
          <Text style={t.titulo}>{tr("Tus grupos")}</Text>
        </View>
        <Boton
          variante={creando ? "suave" : "oscuro"}
          icon={Plus}
          onPress={() => setCreando((c) => !c)}
          style={{ paddingVertical: 10 }}
        >
          {creando ? tr("Cancelar") : tr("Crear grupo")}
        </Boton>
      </View>

      {creando && <FormGrupo nuevo={nuevo} setNuevo={setNuevo} onPublicar={crear} />}

      {misGrupos.length === 0 && !creando && (
        <View style={[s.tarjeta, { alignItems: "center", gap: 8, backgroundColor: C.cardSoft, borderStyle: "dashed", marginBottom: 20 }]}>
          <Users color={C.sky} />
          <Text style={[t.ayuda, { fontSize: 13, textAlign: "center" }]}>
            {tr("Aún no has creado ningún grupo. Es una demostración: los grupos se borran al cerrar la app.")}
          </Text>
        </View>
      )}

      <View style={{ gap: 12 }}>
        {misGrupos.map((g) => (
          <View key={g.id} style={[s.tarjeta, { borderRadius: 16, borderColor: C.gold }]}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <Text style={{ fontFamily: F.display, fontSize: 17, color: C.text, flex: 1 }}>{g.nombre}</Text>
              <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: C.goldSoft }}>
                <Text style={{ fontFamily: F.heavy, fontSize: 11, color: C.goldDark }}>
                  {textoPlazas(g.plazasOcupadas, g.plazasTotal)}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
              <Text style={[t.etiqueta, { letterSpacing: 0 }]}>{rutaPorId(g.rutaId).nombre}</Text>
              <ModoIcon modo={g.modo} color={C.textDim} />
              <Text style={t.dim}>
                {g.modo === "pie" ? tr("A pie") : tr("Bicicleta")} · {RITMO_LABEL[g.ritmo]}
              </Text>
              {g.fecha ? (
                <>
                  <Calendar size={12} color={C.textDim} />
                  <Text style={t.dim}>{formatFecha(g.fecha)}</Text>
                </>
              ) : null}
            </View>
            {g.descripcion ? <Text style={[t.cuerpo, { fontSize: 13, marginTop: 8 }]}>{g.descripcion}</Text> : null}
          </View>
        ))}
      </View>
    </Pantalla>
  );
}
