import {
  FILTRO_PERSONAS_TODAS,
  IDIOMAS,
  RITMO_LABEL,
  cuantosFiltros,
  rangoDeTramos,
  tr,
  tramosDeRango,
  type FiltroPersonas,
  type Ritmo,
} from "@compostela/core";
import { useState } from "react";
import { Text, View } from "react-native";
import { t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { BarraEdad } from "./BarraEdad";
import { Boton, Chip, Fila, Pregunta, s } from "./ui";

const alternar = <T,>(lista: T[], x: T): T[] => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);

/** Panel de filtros de Descubre → Personas. No cambia nada hasta «Ver resultados». */
export function FiltrosPersonas({ inicial, onAplicar, ocupado = false }: { inicial: FiltroPersonas; onAplicar: (f: FiltroPersonas) => void; ocupado?: boolean }) {
  const { perfil } = usePerfilSeguro();
  const [f, setF] = useState(inicial);
  /** En las opciones de una sola elección, volver a pulsar la quita. */
  function una<K extends "genero" | "modo" | "estado">(k: K, v: FiltroPersonas[K]) {
    setF((a) => ({ ...a, [k]: a[k] === v ? null : v }));
  }
  return (
    <View style={[s.tarjeta, { gap: 22 }]}>
      <Text style={t.ayuda}>{tr("Elige a quién quieres ver. Lo que no marques no filtra nada.")}</Text>

      <Pregunta
        titulo={tr("Cerca de mí")}
        ayuda={tr("Tu móvil calcula en qué zona de tu ruta estás (unas 3 etapas) y envía solo eso, nunca tu posición. Os encontráis si los dos lo tenéis activado y estáis en la misma zona. Dura 6 horas.")}
      >
        <Fila>
          <Chip active={f.cerca} onPress={() => setF((a) => ({ ...a, cerca: !a.cerca }))}>{tr("Gente cerca ahora")}</Chip>
        </Fila>
      </Pregunta>

      <Pregunta titulo={tr("Su Camino")}>
        <Fila>
          <Chip active={f.estado === "en-camino"} onPress={() => una("estado", "en-camino")}>{tr("Camino iniciado")}</Chip>
          <Chip active={f.estado === "planificando"} onPress={() => una("estado", "planificando")}>{tr("Planificándolo")}</Chip>
        </Fila>
      </Pregunta>

      <Pregunta titulo={tr("Hombre o mujer")} ayuda={tr("Solo sale quien ha elegido aparecer en este filtro.")}>
        <Fila>
          <Chip active={f.genero === "mujer"} onPress={() => una("genero", "mujer")}>{tr("Mujeres")}</Chip>
          <Chip active={f.genero === "hombre"} onPress={() => una("genero", "hombre")}>{tr("Hombres")}</Chip>
        </Fila>
        {perfil.genero === "mujer" && !perfil.soloMujeres && (
          <Text style={[t.ayuda, { marginTop: 10 }]}>
            {tr("Si además no quieres que te vean hombres, activa «Solo mujeres» en tu perfil.")}
          </Text>
        )}
      </Pregunta>

      <Pregunta titulo={tr("Edad")}>
        <BarraEdad valor={rangoDeTramos(f.edades)} onCambio={(r) => setF((a) => ({ ...a, edades: tramosDeRango(r) }))} />
      </Pregunta>

      <Pregunta titulo={tr("Cómo viaja")}>
        <Fila>
          <Chip active={f.modo === "pie"} onPress={() => una("modo", "pie")}>{tr("A pie")}</Chip>
          <Chip active={f.modo === "bici"} onPress={() => una("modo", "bici")}>{tr("Bicicleta")}</Chip>
        </Fila>
      </Pregunta>

      <Pregunta titulo={tr("Ritmo")} ayuda={tr("Puedes marcar varios.")}>
        <Fila>
          {(Object.keys(RITMO_LABEL) as Ritmo[]).map((r) => (
            <Chip key={r} active={f.ritmos.includes(r)} onPress={() => setF((a) => ({ ...a, ritmos: alternar(a.ritmos, r) }))}>
              {RITMO_LABEL[r]}
            </Chip>
          ))}
        </Fila>
      </Pregunta>

      <Pregunta titulo={tr("Idiomas")}>
        <Fila>
          {IDIOMAS.map((i) => (
            <Chip key={i.k} active={f.idiomas.includes(i.k)} onPress={() => setF((a) => ({ ...a, idiomas: alternar(a.idiomas, i.k) }))}>
              {i.l}
            </Chip>
          ))}
        </Fila>
      </Pregunta>

      <View style={{ gap: 6 }}>
        <Boton variante="oro" onPress={() => onAplicar(f)} disabled={ocupado}>{tr("Ver resultados")}</Boton>
        {cuantosFiltros(f) > 0 && (
          <Boton variante="texto" onPress={() => onAplicar(FILTRO_PERSONAS_TODAS)} disabled={ocupado}>{tr("Quitar filtros")}</Boton>
        )}
      </View>
    </View>
  );
}
