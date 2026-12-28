import {
  C,
  GENEROS,
  IDIOMAS,
  MADRUGARES,
  MAX_DESCRIPCION,
  MOTIVOS,
  NOCHES,
  SOCIABILIDADES,
  motivoEsSensible,
  tr,
  type PerfilUsuario,
} from "@compostela/core";
import { Check } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { avisar, confirmar } from "@/lib/dialogos";
import { t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { Boton, Campo, Chip, Fila, s } from "./ui";

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={t.etiqueta}>{titulo}</Text>
      {children}
    </View>
  );
}

/**
 * Perfil → «Sobre ti»: lo que se eligió en la bienvenida y hasta ahora no se
 * podía cambiar (descripción, idiomas, género, motivo y cómo caminas).
 * Se guarda solo, como el resto del perfil. El motivo religioso pide
 * consentimiento explícito antes de guardarse.
 */
export function SobreTi() {
  const { perfil, actualizar, guardar } = usePerfilSeguro();
  const [descripcion, setDescripcion] = useState(perfil.descripcion);
  const cambiada = descripcion.trim() !== perfil.descripcion.trim();

  function set<K extends keyof PerfilUsuario>(k: K, v: PerfilUsuario[K]) {
    actualizar((p) => ({ ...p, [k]: v }));
  }

  function alternarIdioma(k: PerfilUsuario["idiomas"][number]) {
    const tiene = perfil.idiomas.includes(k);
    if (tiene && perfil.idiomas.length === 1) {
      avisar(tr("Al menos un idioma"), tr("Elige otro idioma antes de quitar este."));
      return;
    }
    set("idiomas", tiene ? perfil.idiomas.filter((x) => x !== k) : [...perfil.idiomas, k]);
  }

  function elegirGenero(k: PerfilUsuario["genero"]) {
    if (k === perfil.genero) return;
    confirmar({
      titulo: tr("¿Cambiar tu género?"),
      texto: tr("Solo se puede cambiar una vez al mes. Si tenías activado «Solo mujeres», se desactivará. En el filtro de hombre o mujer podrás salir a partir de 30 días."),
      boton: tr("Cambiar"),
      // Como en el servidor: lo elegido para el género anterior ya no vale.
      alAceptar: () => actualizar((p) => ({ ...p, genero: k, soloMujeres: false, enFiltroGenero: null })),
    });
  }

  function elegirMotivo(k: PerfilUsuario["motivo"]) {
    if (k === perfil.motivo) return;
    if (!motivoEsSensible(k)) {
      set("motivo", k);
      return;
    }
    confirmar({
      titulo: tr("Acepto que se guarde este dato"),
      texto: tr("Las creencias religiosas son un dato especialmente protegido. Solo lo usamos para emparejarte, nunca se muestra a otros peregrinos y puedes retirarlo cuando quieras."),
      boton: tr("Acepto"),
      alAceptar: async () => {
        const r = await guardar({ ...perfil, motivo: k }, { aceptaSensible: true });
        if (!r.ok) avisar(tr("No se ha podido guardar"), r.error);
      },
    });
  }

  return (
    <View style={[s.tarjeta, { gap: 16 }]}>
      <Text style={t.titulo}>{tr("Sobre ti")}</Text>

      <Bloque titulo={tr("TU DESCRIPCIÓN")}>
        <Campo
          value={descripcion}
          onChangeText={(v) => setDescripcion(v.slice(0, MAX_DESCRIPCION))}
          multiline
          maxLength={MAX_DESCRIPCION}
          placeholder={tr("Cuenta algo de ti: cómo caminas, qué te gusta…")}
          accessibilityLabel={tr("Tu descripción")}
          style={{ minHeight: 90 }}
        />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={t.ayuda}>{`${descripcion.length}/${MAX_DESCRIPCION}`}</Text>
          <Boton variante="suave" icon={Check} disabled={!cambiada} onPress={() => set("descripcion", descripcion.trim())}>
            {tr("Guardar descripción")}
          </Boton>
        </View>
      </Bloque>

      <Bloque titulo={tr("IDIOMAS QUE HABLAS")}>
        <Fila>
          {IDIOMAS.map((i) => (
            <Chip key={i.k} active={perfil.idiomas.includes(i.k)} onPress={() => alternarIdioma(i.k)}>
              {i.l}
            </Chip>
          ))}
        </Fila>
      </Bloque>

      <Bloque titulo={tr("GÉNERO")}>
        <Fila>
          {GENEROS.map((g) => (
            <Chip key={g.k} active={perfil.genero === g.k} onPress={() => elegirGenero(g.k)}>
              {g.l}
            </Chip>
          ))}
        </Fila>
      </Bloque>

      <Bloque titulo={tr("¿POR QUÉ HACES EL CAMINO?")}>
        <Fila>
          {MOTIVOS.map((m) => (
            <Chip key={m.k} active={perfil.motivo === m.k} onPress={() => elegirMotivo(m.k)}>
              {m.l}
            </Chip>
          ))}
        </Fila>
        <Text style={t.ayuda}>{tr("Tu motivo nunca se muestra a otros peregrinos: solo ayuda a emparejarte.")}</Text>
      </Bloque>

      <Bloque titulo={tr("CAMINANDO, ¿ERES DE HABLAR?")}>
        <Fila>
          {SOCIABILIDADES.map((o) => (
            <Chip key={o.k} active={perfil.sociabilidad === o.k} onPress={() => set("sociabilidad", o.k)}>
              {o.l}
            </Chip>
          ))}
        </Fila>
      </Bloque>

      <Bloque titulo={tr("¿MADRUGAS?")}>
        <Fila>
          {MADRUGARES.map((o) => (
            <Chip key={o.k} active={perfil.madrugar === o.k} onPress={() => set("madrugar", o.k)}>
              {o.l}
            </Chip>
          ))}
        </Fila>
      </Bloque>

      <Bloque titulo={tr("POR LA NOCHE")}>
        <Fila>
          {NOCHES.map((o) => (
            <Chip key={o.k} active={perfil.noche === o.k} onPress={() => set("noche", o.k)}>
              {o.l}
            </Chip>
          ))}
        </Fila>
      </Bloque>

      <Text style={[t.ayuda, { color: C.textDim }]}>{tr("Los cambios se guardan solos.")}</Text>
    </View>
  );
}
