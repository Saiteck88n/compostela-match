import {
  AVATARES,
  C,
  NUEVO_GRUPO_VACIO,
  PLAZAS_MAX,
  PLAZAS_MIN,
  RITMO_LABEL,
  RITMOS,
  formatFecha,
  grupoValido,
  rutaPorId,
  type Grupo,
  type NuevoGrupo,
} from "@compostela/core";
import { Bike, Calendar, Footprints, Plus, Users } from "lucide-react-native";
import { useState } from "react";
import { Text, View } from "react-native";
import { CampoFecha, CampoNumero } from "@/components/campos";
import { Pantalla } from "@/components/Pantalla";
import { Boton, Campo, Chip, Fila, ModoIcon, s } from "@/components/ui";
import { F, t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";

export default function GruposTab() {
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
          <Text style={t.etiqueta}>GRUPOS</Text>
          <Text style={t.titulo}>Tus grupos</Text>
        </View>
        <Boton
          variante={creando ? "suave" : "oscuro"}
          icon={Plus}
          onPress={() => setCreando((c) => !c)}
          style={{ paddingVertical: 10 }}
        >
          {creando ? "Cancelar" : "Crear grupo"}
        </Boton>
      </View>

      {creando && (
        <View style={[s.tarjeta, { padding: 20, marginBottom: 20, gap: 16 }]}>
          <Campo
            value={nuevo.nombre}
            onChangeText={(v) => setNuevo((n) => ({ ...n, nombre: v }))}
            placeholder="Nombre del grupo"
            maxLength={40}
            accessibilityLabel="Nombre del grupo"
          />
          <Campo
            value={nuevo.descripcion}
            onChangeText={(v) => setNuevo((n) => ({ ...n, descripcion: v }))}
            placeholder="¿Qué buscáis? Ej: gente tranquila, con ganas de fotos y buena mesa"
            multiline
            maxLength={240}
            accessibilityLabel="Descripción del grupo"
          />
          <Fila>
            <Chip icon={Footprints} active={nuevo.modo === "pie"} onPress={() => setNuevo((n) => ({ ...n, modo: "pie" }))}>
              A pie
            </Chip>
            <Chip icon={Bike} active={nuevo.modo === "bici"} onPress={() => setNuevo((n) => ({ ...n, modo: "bici" }))}>
              Bicicleta
            </Chip>
          </Fila>
          <Fila>
            {RITMOS.map((r) => (
              <Chip key={r} active={nuevo.ritmo === r} onPress={() => setNuevo((n) => ({ ...n, ritmo: r }))}>
                {RITMO_LABEL[r]}
              </Chip>
            ))}
          </Fila>
          <View style={{ gap: 6 }}>
            <Text style={t.dim}>Fecha de inicio</Text>
            <CampoFecha valor={nuevo.fecha} onCambio={(v) => setNuevo((n) => ({ ...n, fecha: v }))} />
          </View>
          <View style={{ gap: 6, alignSelf: "flex-start" }}>
            <Text style={t.dim}>Plazas</Text>
            <CampoNumero
              valor={nuevo.plazas}
              min={PLAZAS_MIN}
              max={PLAZAS_MAX}
              onCambio={(n) => setNuevo((g) => ({ ...g, plazas: n }))}
              etiqueta="plazas"
            />
          </View>
          <Boton variante="oro" onPress={crear} disabled={!grupoValido(nuevo)}>
            Publicar grupo
          </Boton>
        </View>
      )}

      {misGrupos.length === 0 && !creando && (
        <View style={[s.tarjeta, { alignItems: "center", gap: 8, backgroundColor: C.cardSoft, borderStyle: "dashed", marginBottom: 20 }]}>
          <Users color={C.sky} />
          <Text style={[t.ayuda, { fontSize: 13, textAlign: "center" }]}>
            Aún no has creado ni te has unido a ningún grupo. Crea uno o búscalos en Descubre → Grupos.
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
                  {g.plazasOcupadas}/{g.plazasTotal} plazas
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
              <Text style={[t.etiqueta, { letterSpacing: 0 }]}>{rutaPorId(g.rutaId).nombre}</Text>
              <ModoIcon modo={g.modo} color={C.textDim} />
              <Text style={t.dim}>
                {g.modo === "pie" ? "A pie" : "Bicicleta"} · {RITMO_LABEL[g.ritmo]}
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
