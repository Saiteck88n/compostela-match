import { C, localeApp, motivoMedida, textoMedida, tr } from "@compostela/core";
import { Scale } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { avisar, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { ErrorMedida, reclamacionesPendientes, resolverMedida, type ReclamacionPendiente } from "@/lib/medidas-remoto";
import { supabase } from "@/lib/supabase";
import { Boton, Campo, Fila, s } from "./ui";

/** Moderación: reclamaciones, y perfiles ocultos que no tienen ninguna denuncia abierta. */
export function ColaReclamaciones({ recarga }: { recarga: number }) {
  const sb = supabase!;
  const [cola, setCola] = useState<ReclamacionPendiente[]>([]);
  const [error, setError] = useState("");
  const [otra, setOtra] = useState(0);
  useEffect(() => {
    let vivo = true;
    reclamacionesPendientes(sb)
      .then((c) => {
        if (!vivo) return;
        setCola(c);
        setError("");
      })
      .catch((e) => vivo && setError(e instanceof ErrorMedida ? e.message : tr("Algo ha fallado.")));
    return () => {
      vivo = false;
    };
  }, [sb, recarga, otra]);

  if (error) return <Text style={[t.ayuda, { color: C.coral }]}>{error}</Text>;
  if (cola.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Scale color={C.sky} />
        <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text }}>{tr("Reclamaciones ({n})", { n: cola.length })}</Text>
      </View>
      {cola.map((r) => (
        <Reclamacion key={r.id} r={r} alTerminar={() => setOtra((n) => n + 1)} />
      ))}
    </View>
  );
}

function Reclamacion({ r, alTerminar }: { r: ReclamacionPendiente; alTerminar: () => void }) {
  const sb = supabase!;
  const [respuesta, setRespuesta] = useState("");
  const [ocupado, setOcupado] = useState(false);

  function decidir(mantener: boolean) {
    confirmar({
      titulo: mantener ? tr("Mantener la decisión") : tr("Dar la razón a {nombre}", { nombre: r.usuario ?? tr("esta cuenta") }),
      texto: mantener
        ? tr("Se le dirá que lo habéis revisado, con tu respuesta.")
        : r.tipo === "perfil" ? tr("Su perfil vuelve a verse y se le dirá.") : tr("Se le dirá que puede volver a subir las fotos."),
      boton: mantener ? tr("Mantener") : tr("Dar la razón"),
      tranquilo: !mantener,
      alAceptar: async () => {
        setOcupado(true);
        try {
          await resolverMedida(sb, r.id, mantener, respuesta);
          alTerminar();
        } catch (e) {
          avisar(tr("No se ha guardado"), e instanceof ErrorMedida ? e.message : tr("Inténtalo de nuevo."));
        } finally {
          setOcupado(false);
        }
      },
    });
  }

  return (
    <View style={[s.tarjeta, { gap: 8 }]}>
      <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text }}>{r.usuario ?? tr("Cuenta borrada")}</Text>
      <Text style={t.dim}>
        {new Date(r.desde).toLocaleString(localeApp(), { dateStyle: "short", timeStyle: "short" })}
        {` · ${motivoMedida(r.motivo)}`}
      </Text>
      <Text style={t.ayuda}>{tr("Lo que ve: «{titulo}»", { titulo: textoMedida(r).titulo })}</Text>
      {r.texto ? (
        <View style={{ backgroundColor: C.cardSoft, borderRadius: 10, padding: 10 }}>
          <Text selectable style={t.cuerpo}>{r.texto}</Text>
        </View>
      ) : (
        <Text style={t.cuerpo}>{tr("No ha reclamado, pero sigue oculto y no queda ninguna denuncia abierta.")}</Text>
      )}
      {r.con_denuncia ? (
        <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.text }}>{tr("Tenlo en cuenta al decidir su denuncia, más abajo.")}</Text>
      ) : (
        <>
          {r.decidi_yo ? <Text style={[t.ayuda, { color: C.coral }]}>{tr("Esto lo decidiste tú. Mejor que lo revise otra persona.")}</Text> : null}
          <Campo
            value={respuesta}
            onChangeText={setRespuesta}
            multiline
            maxLength={1000}
            placeholder={tr("Explícale la decisión (lo leerá). No digas quién denunció.")}
            accessibilityLabel={tr("Respuesta a la reclamación")}
          />
          <Fila>
            <Boton variante="oro" disabled={ocupado} onPress={() => decidir(false)}>{tr("Dar la razón")}</Boton>
            <Boton variante="suave" disabled={ocupado} onPress={() => decidir(true)}>{tr("Mantener")}</Boton>
          </Fila>
        </>
      )}
    </View>
  );
}
