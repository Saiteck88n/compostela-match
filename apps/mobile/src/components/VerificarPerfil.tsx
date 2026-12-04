import { C, textoGesto, tr } from "@compostela/core";
import { BadgeCheck, Camera } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { elegirFoto } from "@/lib/foto";
import { usePerfil } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import {
  ErrorVerificacion,
  empezarVerificacion,
  enviarSelfie,
  miVerificacion,
  type MiVerificacion,
} from "@/lib/verificacion-remoto";
import { Boton, s } from "./ui";

/**
 * Perfil → «Verifica tu perfil» (gratis). Selfie con un gesto que elige el
 * servidor; lo revisa una persona de moderación y se borra al decidir.
 */
export function VerificarPerfil() {
  const { sesion } = usePerfil();
  const [estado, setEstado] = useState<MiVerificacion | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let vivo = true;
    miVerificacion(supabase).then((v) => vivo && setEstado(v));
    return () => {
      vivo = false;
    };
  }, [recarga]);

  if (!supabase || !sesion || !estado) return null;
  const sb = supabase;

  async function empezar() {
    setOcupado(true);
    try {
      const gesto = await empezarVerificacion(sb);
      setEstado({ ...estado!, estado: "preparando", gesto });
    } catch (e) {
      avisar(tr("No se ha podido"), e instanceof ErrorVerificacion ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  async function hacerSelfie() {
    setOcupado(true);
    try {
      const r = await elegirFoto("camara");
      if (!r.ok) {
        if (!r.cancelada) avisar(tr("No se ha podido"), r.error);
        return;
      }
      await enviarSelfie(sb, sesion!.user.id, r.dataUrl);
      setRecarga((n) => n + 1);
      avisar(tr("Selfie enviado"), tr("Lo revisaremos pronto. Cuando esté, verás la marca de verificado en tu perfil."));
    } catch (e) {
      avisar(tr("No se ha podido"), e instanceof ErrorVerificacion ? e.message : tr("Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View style={[s.tarjeta, { gap: 8 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <BadgeCheck size={18} color={estado.verificado ? C.sky : C.textDim} />
        <Text style={{ fontFamily: F.heavy, fontSize: 16, color: C.text, flex: 1 }}>
          {estado.verificado ? tr("Perfil verificado") : tr("Verifica tu perfil")}
        </Text>
      </View>
      {estado.verificado ? (
        <Text style={t.ayuda}>
          {tr("Los demás ven la marca de verificado junto a tu nombre. Si cambias tu foto, tendrás que verificarte de nuevo.")}
        </Text>
      ) : estado.estado === "pendiente" ? (
        <Text style={t.ayuda}>{tr("Tu selfie está en revisión. Te pondremos la marca en cuanto lo revisemos.")}</Text>
      ) : estado.estado === "preparando" && estado.gesto ? (
        <>
          <Text style={t.cuerpo}>
            {tr("Hazte un selfie haciendo este gesto, con la cara bien visible:")}
          </Text>
          <Text style={{ fontFamily: F.heavy, fontSize: 16, color: C.skyDark }}>{textoGesto(estado.gesto)}</Text>
          <Boton variante="oro" icon={Camera} onPress={hacerSelfie} disabled={ocupado}>
            {ocupado ? tr("Enviando…") : tr("Hacer el selfie")}
          </Boton>
        </>
      ) : (
        <>
          <Text style={t.ayuda}>
            {tr("Gana confianza: un selfie con un gesto que te pedimos demuestra que tu foto eres tú. Lo revisa una persona y se borra al terminar. Gratis.")}
          </Text>
          {estado.estado === "caducada" && (
            <Text style={t.ayuda}>
              {tr("Tu última solicitud caducó sin revisarse. Puedes pedirla otra vez.")}
            </Text>
          )}
          {estado.estado === "rechazada" && (
            <Text style={[t.ayuda, { color: C.coral }]}>
              {tr("La última vez no pudimos confirmarlo. Asegúrate de que tu foto de perfil muestra tu cara y repite el gesto.")}
            </Text>
          )}
          <Boton variante="suave" icon={BadgeCheck} onPress={empezar} disabled={ocupado}>
            {tr("Empezar la verificación")}
          </Boton>
        </>
      )}
    </View>
  );
}
