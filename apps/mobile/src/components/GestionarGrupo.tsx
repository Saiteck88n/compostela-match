import { C, PLAZAS_MAX, PLAZAS_MIN, fichaGrupoValida, tr, type FichaGrupo, type InvitableGrupo, type MiGrupo } from "@compostela/core";
import { ImagePlus, Trash2, UserPlus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { avisar, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { elegirFoto } from "@/lib/foto";
import { ErrorGrupo, cambiarFotoGrupo, conexionesParaGrupo, editarGrupo, invitarAGrupo } from "@/lib/grupos-remoto";
import { supabase } from "@/lib/supabase";
import { CampoNumero } from "./campos";
import { FechasGrupo } from "./FechasGrupo";
import { FotoGrupo } from "./FotoGrupo";
import { InvitarGrupo } from "./InvitarGrupo";
import { PrivacidadGrupo } from "./PrivacidadGrupo";
import { Boton, Campo, Fila, s } from "./ui";

const motivo = (e: unknown) => (e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."));

/** Quien organiza: foto, nombre, descripción y plazas del grupo. */
export function FichaDelGrupo({
  grupo,
  yo,
  foto,
  alCambiar,
}: {
  grupo: MiGrupo;
  yo: string;
  foto?: string;
  alCambiar: () => void;
}) {
  const sb = supabase!;
  const [ficha, setFicha] = useState<FichaGrupo>({
    nombre: grupo.nombre,
    descripcion: grupo.descripcion,
    plazas: grupo.plazas,
    privado: grupo.privado,
    inicio: grupo.fecha_inicio ?? "",
    fin: grupo.fecha_fin ?? "",
  });
  const [ocupado, setOcupado] = useState(false);
  const integrantes = grupo.miembros.length;
  const cambiada =
    ficha.nombre.trim() !== grupo.nombre ||
    ficha.descripcion.trim() !== grupo.descripcion ||
    ficha.plazas !== grupo.plazas ||
    ficha.privado !== grupo.privado ||
    ficha.inicio !== (grupo.fecha_inicio ?? "") ||
    ficha.fin !== (grupo.fecha_fin ?? "");

  async function hacer(accion: () => Promise<void>) {
    setOcupado(true);
    try {
      await accion();
      alCambiar();
    } catch (e) {
      avisar(tr("No se ha guardado"), motivo(e));
    } finally {
      setOcupado(false);
    }
  }

  async function ponerFoto() {
    const r = await elegirFoto("galeria");
    if (r.ok) await hacer(() => cambiarFotoGrupo(sb, yo, grupo, r.dataUrl));
    else if (!r.cancelada) avisar(tr("No se ha guardado"), r.error);
  }

  return (
    <View style={[s.tarjeta, { gap: 14 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <FotoGrupo nombre={grupo.nombre} uri={foto} lado={72} />
        <Fila style={{ flex: 1 }}>
          <Boton variante="suave" icon={ImagePlus} onPress={ponerFoto} disabled={ocupado}>
            {grupo.con_foto ? tr("Cambiar la foto") : tr("Poner una foto")}
          </Boton>
          {grupo.con_foto && (
            <Boton
              variante="texto"
              icon={Trash2}
              disabled={ocupado}
              onPress={() =>
                confirmar({
                  titulo: tr("¿Quitar la foto del grupo?"),
                  texto: tr("Se borra y nadie la verá más."),
                  boton: tr("Quitar"),
                  alAceptar: () => hacer(() => cambiarFotoGrupo(sb, yo, grupo, null)),
                })
              }
            >
              {tr("Quitar")}
            </Boton>
          )}
        </Fila>
      </View>
      <Text style={[t.ayuda, { fontSize: 12 }]}>
        {tr("La foto solo la ven los integrantes del grupo.")} {tr("Sin desnudos ni imágenes sexuales o violentas: se quitan y puedes perder la cuenta.")}
      </Text>
      <View style={{ gap: 6 }}>
        <Text style={t.dim}>{tr("Nombre del grupo")}</Text>
        <Campo
          value={ficha.nombre}
          onChangeText={(nombre) => setFicha((f) => ({ ...f, nombre }))}
          maxLength={40}
          accessibilityLabel={tr("Nombre del grupo")}
        />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={t.dim}>{tr("Descripción del grupo")}</Text>
        <Campo
          value={ficha.descripcion}
          onChangeText={(descripcion) => setFicha((f) => ({ ...f, descripcion }))}
          multiline
          maxLength={240}
          accessibilityLabel={tr("Descripción del grupo")}
        />
      </View>
      <View style={{ gap: 6, alignSelf: "flex-start" }}>
        <Text style={t.dim}>{tr("Plazas")}</Text>
        <CampoNumero
          valor={ficha.plazas}
          min={Math.max(PLAZAS_MIN, integrantes)}
          max={PLAZAS_MAX}
          onCambio={(plazas) => setFicha((f) => ({ ...f, plazas }))}
          etiqueta={tr("plazas")}
        />
      </View>
      <FechasGrupo inicio={ficha.inicio} fin={ficha.fin} onCambio={(inicio, fin) => setFicha((f) => ({ ...f, inicio, fin }))} />
      <PrivacidadGrupo privado={ficha.privado} onCambio={(privado) => setFicha((f) => ({ ...f, privado }))} />
      <Boton
        variante="oro"
        onPress={() => hacer(() => editarGrupo(sb, grupo, ficha))}
        disabled={!cambiada || !fichaGrupoValida(ficha, integrantes) || ocupado}
      >
        {ocupado ? tr("Guardando…") : tr("Guardar cambios")}
      </Boton>
    </View>
  );
}

/** Quien organiza: invita a sus conexiones o comparte un enlace. Nadie entra sin aceptar. */
export function AnadirPersonas({ grupo }: { grupo: MiGrupo }) {
  const sb = supabase!;
  const [gente, setGente] = useState<InvitableGrupo[] | null>(null);
  const [error, setError] = useState("");
  const [invitando, setInvitando] = useState("");
  const completo = grupo.ocupadas >= grupo.plazas;

  useEffect(() => {
    let vivo = true;
    conexionesParaGrupo(sb, grupo.id)
      .then((g) => vivo && setGente(g))
      .catch((e) => vivo && setError(motivo(e)));
    return () => {
      vivo = false;
    };
  }, [sb, grupo.id, grupo.ocupadas]);

  async function invitar(id: string) {
    setInvitando(id);
    try {
      await invitarAGrupo(sb, grupo.id, id);
      setGente((l) => l?.map((x) => (x.id === id ? { ...x, invitada: true } : x)) ?? null);
    } catch (e) {
      avisar(tr("No se ha podido"), motivo(e));
    } finally {
      setInvitando("");
    }
  }

  return (
    <View style={[s.tarjeta, { gap: 12 }]}>
      <Text style={{ fontFamily: F.display, fontSize: 17, color: C.text }}>{tr("Añadir personas")}</Text>
      {completo ? (
        <Text style={t.ayuda}>{tr("El grupo está completo. Sube las plazas para invitar a alguien más.")}</Text>
      ) : (
        <>
          {error ? <Text style={[t.ayuda, { color: C.coral }]}>{error}</Text> : null}
          {gente?.length === 0 && (
            <Text style={t.ayuda}>{tr("Aquí saldrán tus conexiones que aún no están en el grupo.")}</Text>
          )}
          {gente?.map((p) => (
            <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={[t.cuerpo, { flex: 1, fontFamily: F.bold }]} numberOfLines={1}>
                {p.usuario}
              </Text>
              {p.invitada ? (
                <Text style={t.ayuda}>{tr("Invitación enviada")}</Text>
              ) : (
                <Boton
                  variante="texto"
                  icon={UserPlus}
                  onPress={() => invitar(p.id)}
                  disabled={invitando !== ""}
                  accessibilityLabel={tr("Invitar a {usuario}", { usuario: p.usuario })}
                >
                  {tr("Invitar")}
                </Boton>
              )}
            </View>
          ))}
          {gente && gente.length > 0 && (
            <Text style={[t.ayuda, { fontSize: 12 }]}>{tr("Verá la invitación en Chats → Grupos y entrará solo si acepta.")}</Text>
          )}
          <InvitarGrupo g={grupo} />
        </>
      )}
    </View>
  );
}
