import { C, MAX_FOTOS_EXTRA, tr } from "@compostela/core";
import { Plus, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { confirmar } from "@/lib/dialogos";
import { t } from "@/lib/estilo";
import { elegirFoto } from "@/lib/foto";
import { anadirFotoExtra, misFotosExtra, quitarFotoExtra, type FotoExtra } from "@/lib/mis-fotos-remoto";
import { ErrorPerfil } from "@/lib/perfil-remoto";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import { Boton, Pregunta } from "./ui";

const LADO = 96;

/** Hasta tres fotos más. La elegida se enseña antes de subirla; quitar es al momento. */
export function MasFotos() {
  const { sesion } = usePerfilSeguro();
  const sb = supabase;
  const uid = sesion?.user.id;
  const [fotos, setFotos] = useState<FotoExtra[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  /** Foto elegida que aún no se ha subido. */
  const [nueva, setNueva] = useState("");

  useEffect(() => {
    if (!sb || !uid) return;
    let vivo = true;
    misFotosExtra(sb, uid)
      .then((f) => vivo && setFotos(f))
      .catch((e) => vivo && setError(e instanceof ErrorPerfil ? e.message : tr("Algo ha fallado. Inténtalo de nuevo.")));
    return () => {
      vivo = false;
    };
  }, [sb, uid]);

  if (!sb || !uid) return null;

  async function hacer(cambio: () => Promise<void>) {
    if (!sb || !uid || ocupado) return;
    setOcupado(true);
    setError("");
    try {
      await cambio();
      setFotos(await misFotosExtra(sb, uid));
    } catch (e) {
      setError(e instanceof ErrorPerfil ? e.message : tr("Algo ha fallado. Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  async function elegir() {
    if (ocupado) return;
    setOcupado(true);
    setError("");
    const r = await elegirFoto("galeria");
    if (r.ok) setNueva(r.dataUrl);
    else if (!r.cancelada) setError(r.error);
    setOcupado(false);
  }

  const subir = () =>
    hacer(async () => {
      await anadirFotoExtra(sb, uid, nueva, (fotos ?? []).map((f) => f.orden));
      setNueva("");
    });

  const quitar = (f: FotoExtra) =>
    confirmar({
      titulo: tr("Quitar esta foto"),
      texto: tr("Se borra de tu perfil y de nuestro servidor."),
      boton: tr("Quitar"),
      alAceptar: () => hacer(() => quitarFotoExtra(sb, uid, f)),
    });

  return (
    <Pregunta titulo={tr("Más fotos")} ayuda={tr("Hasta 3 más. Las ve quien puede ver tu foto principal.")}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {(fotos ?? []).map((f, i) => (
          <View key={f.ruta} style={{ width: LADO, height: LADO }}>
            <Image
              source={{ uri: f.url }}
              accessibilityLabel={tr("Tu foto {n}", { n: i + 2 })}
              style={{ width: LADO, height: LADO, borderRadius: 14, backgroundColor: C.cardSoft }}
            />
            <Pressable
              onPress={() => quitar(f)}
              disabled={ocupado}
              accessibilityRole="button"
              accessibilityLabel={tr("Quitar la foto {n}", { n: i + 2 })}
              hitSlop={8}
              style={{ position: "absolute", top: 4, right: 4, width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(20, 18, 15, 0.7)", alignItems: "center", justifyContent: "center" }}
            >
              <X size={16} color={C.blanco} />
            </Pressable>
          </View>
        ))}
        {ocupado || (!fotos && !error) ? (
          <View style={{ width: LADO, height: LADO, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color={C.sky} />
          </View>
        ) : fotos && !nueva && fotos.length < MAX_FOTOS_EXTRA ? (
          <Pressable
            onPress={elegir}
            accessibilityRole="button"
            accessibilityLabel={tr("Añadir foto")}
            style={{ width: LADO, height: LADO, borderRadius: 14, borderWidth: 2, borderStyle: "dashed", borderColor: C.line, alignItems: "center", justifyContent: "center" }}
          >
            <Plus color={C.sky} />
          </Pressable>
        ) : null}
      </View>
      {nueva ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: C.goldSoft }}>
          <Image source={{ uri: nueva }} accessibilityLabel={tr("Foto elegida")} style={{ width: LADO, height: LADO, borderRadius: 14 }} />
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={t.cuerpo}>{tr("¿Añadir esta foto? Aún no se ha subido.")}</Text>
            <Boton variante="oro" onPress={subir} disabled={ocupado}>
              {ocupado ? tr("Guardando…") : tr("Añadir")}
            </Boton>
            <Boton variante="suave" onPress={() => setNueva("")} disabled={ocupado}>
              {tr("Descartar")}
            </Boton>
          </View>
        </View>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[t.ayuda, { color: C.coral, marginTop: 8 }]}>{error}</Text>
      ) : null}
    </Pregunta>
  );
}
