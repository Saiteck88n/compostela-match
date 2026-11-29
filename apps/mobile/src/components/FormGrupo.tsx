import { PLAZAS_MAX, PLAZAS_MIN, RITMO_LABEL, RITMOS, grupoValido, hoyISO, type NuevoGrupo } from "@compostela/core";
import { Bike, Footprints } from "lucide-react-native";
import { Text, View } from "react-native";
import { CampoFecha, CampoNumero } from "./campos";
import { Boton, Campo, Chip, Fila, s } from "./ui";
import { t } from "@/lib/estilo";

/** Formulario para crear un grupo (igual con datos de ejemplo o reales). */
export function FormGrupo({
  nuevo,
  setNuevo,
  onPublicar,
  publicando = false,
}: {
  nuevo: NuevoGrupo;
  setNuevo: (f: (n: NuevoGrupo) => NuevoGrupo) => void;
  onPublicar: () => void;
  publicando?: boolean;
}) {
  return (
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
        <CampoFecha valor={nuevo.fecha} minimo={hoyISO()} etiqueta="Fecha de inicio del grupo" onCambio={(v) => setNuevo((n) => ({ ...n, fecha: v }))} />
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
      <Boton variante="oro" onPress={onPublicar} disabled={!grupoValido(nuevo) || publicando}>
        {publicando ? "Publicando…" : "Publicar grupo"}
      </Boton>
    </View>
  );
}
