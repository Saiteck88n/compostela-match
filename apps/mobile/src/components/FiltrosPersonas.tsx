import {
  C,
  FILTRO_PERSONAS_TODAS,
  IDIOMAS,
  RITMO_LABEL,
  TRAMOS_EDAD,
  cuantosFiltros,
  tr,
  type FiltroPersonas,
  type PerfilUsuario,
  type Ritmo,
} from "@compostela/core";
import { useState } from "react";
import { Text, View } from "react-native";
import { t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { Boton, Chip, Fila, Pregunta, s } from "./ui";

const alternar = <T,>(lista: T[], x: T): T[] => (lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x]);

/** Panel de filtros de Descubre → Personas. No cambia nada hasta «Ver resultados». */
export function FiltrosPersonas({ inicial, onAplicar }: { inicial: FiltroPersonas; onAplicar: (f: FiltroPersonas) => void }) {
  const { perfil } = usePerfilSeguro();
  const [f, setF] = useState(inicial);
  /** En las opciones de una sola elección, volver a pulsar la quita. */
  function una<K extends "genero" | "modo" | "ritmo">(k: K, v: FiltroPersonas[K]) {
    setF((a) => ({ ...a, [k]: a[k] === v ? null : v }));
  }
  return (
    <View style={[s.tarjeta, { gap: 22 }]}>
      <Text style={t.ayuda}>{tr("Elige a quién quieres ver. Lo que no marques no filtra nada.")}</Text>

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
        <Fila>
          {TRAMOS_EDAD.map((x) => (
            <Chip key={x} active={f.edades.includes(x)} onPress={() => setF((a) => ({ ...a, edades: alternar(a.edades, x) }))}>
              {x}
            </Chip>
          ))}
        </Fila>
      </Pregunta>

      <Pregunta titulo={tr("Cómo camina")}>
        <Fila>
          <Chip active={f.modo === "pie"} onPress={() => una("modo", "pie")}>{tr("A pie")}</Chip>
          <Chip active={f.modo === "bici"} onPress={() => una("modo", "bici")}>{tr("Bicicleta")}</Chip>
        </Fila>
      </Pregunta>

      <Pregunta titulo={tr("Ritmo")}>
        <Fila>
          {(Object.keys(RITMO_LABEL) as Ritmo[]).map((r) => (
            <Chip key={r} active={f.ritmo === r} onPress={() => una("ritmo", r)}>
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
        <Boton variante="oro" onPress={() => onAplicar(f)}>{tr("Ver resultados")}</Boton>
        {cuantosFiltros(f) > 0 && (
          <Boton variante="texto" onPress={() => onAplicar(FILTRO_PERSONAS_TODAS)}>{tr("Quitar filtros")}</Boton>
        )}
      </View>
    </View>
  );
}

/** Filtrar por género lo revela: antes de salir ahí, cada persona elige. */
export function PreguntaFiltroGenero({ perfil, onElegir }: { perfil: PerfilUsuario; onElegir: (salir: boolean) => void }) {
  return (
    <View style={[s.tarjeta, { gap: 10, marginBottom: 16, borderColor: C.gold }]}>
      <Text style={t.etiqueta}>{tr("NUEVO: BUSCAR POR HOMBRE O MUJER")}</Text>
      <Text style={t.cuerpo}>
        {perfil.genero === "mujer"
          ? tr("¿Quieres salir cuando alguien busque solo mujeres?")
          : tr("¿Quieres salir cuando alguien busque solo hombres?")}
      </Text>
      <Text style={t.ayuda}>
        {tr("Si dices que sí, quien te encuentre así sabrá tu género. Si dices que no, sigues saliendo en Descubre como siempre. Puedes cambiarlo en tu perfil.")}
      </Text>
      <Fila>
        <Boton variante="suave" onPress={() => onElegir(true)}>{tr("Sí, quiero salir")}</Boton>
        <Boton variante="suave" onPress={() => onElegir(false)}>{tr("No quiero salir")}</Boton>
      </Fila>
    </View>
  );
}
