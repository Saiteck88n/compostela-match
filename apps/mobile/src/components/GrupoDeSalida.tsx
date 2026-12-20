import { C, formatFecha, rutaPorId, tr, type MiSalida } from "@compostela/core";
import { router, useFocusEffect } from "expo-router";
import { CalendarDays, MessageCircle, Share2, Users } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { compartirTexto } from "@/lib/compartir";
import { avisar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { ErrorGrupo, miSalida, unirmeASalida } from "@/lib/grupos-remoto";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { supabase } from "@/lib/supabase";
import { Boton, s } from "./ui";

/**
 * El grupo de salida de tu semana: quien sale la misma semana por la misma
 * ruta (y del mismo modo) acaba en la misma sala. Se entra sin esperar.
 */
export function GrupoDeSalida() {
  const sb = supabase;
  const { perfil } = usePerfilSeguro();
  const [salida, setSalida] = useState<MiSalida | null>(null);
  const [cargado, setCargado] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!sb) return;
      let vivo = true;
      miSalida(sb)
        .then((x) => {
          if (!vivo) return;
          setSalida(x);
          setCargado(true);
        })
        .catch(() => vivo && setCargado(true));
      return () => {
        vivo = false;
      };
    }, [sb]),
  );

  if (!sb || !cargado) return null;

  async function entrar() {
    if (!sb || ocupado) return;
    setOcupado(true);
    try {
      const id = salida?.soy_miembro && salida.grupo_id ? salida.grupo_id : await unirmeASalida(sb);
      router.push({ pathname: "/grupo/[id]", params: { id: String(id) } });
    } catch (e) {
      avisar(tr("No se ha podido"), e instanceof ErrorGrupo ? e.message : tr("Algo ha fallado. Inténtalo de nuevo."));
    } finally {
      setOcupado(false);
    }
  }

  const ruta = rutaPorId(perfil.rutaId).nombre;

  return (
    <View style={[s.tarjeta, { gap: 10, marginBottom: 18, borderColor: C.sky, borderWidth: 2 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <CalendarDays size={18} color={C.skyDark} />
        <Text style={{ fontFamily: F.heavy, fontSize: 12, letterSpacing: 1, color: C.skyDark }}>{tr("TU SEMANA DE SALIDA")}</Text>
      </View>
      {!salida ? (
        <>
          <Text style={t.cuerpo}>
            {tr("Pon tu fecha de salida y te juntamos con quien sale tu misma semana por tu ruta.")}
          </Text>
          <Boton variante="suave" onPress={() => router.navigate("/perfil")}>
            {tr("Poner mi fecha de salida")}
          </Boton>
        </>
      ) : (
        <>
          <Text style={{ fontFamily: F.display, fontSize: 18, color: C.text }}>
            {tr("{ruta} · salida semana del {fecha}", { ruta, fecha: formatFecha(salida.semana) })}
          </Text>
          <Text style={t.ayuda}>
            {salida.soy_miembro
              ? tr("Ya estás dentro. Aquí está la gente que sale tu misma semana.")
              : salida.personas === 0
                ? tr("Sé la primera persona: quien salga tu semana por tu ruta se unirá a este grupo.")
                : salida.personas === 1
                  ? tr("Ya hay 1 peregrino que sale tu semana. Entra y saluda.")
                  : tr("Ya hay {n} peregrinos que salen tu semana. Entra y saluda.", { n: salida.personas })}
          </Text>
          <Boton variante="oro" icon={salida.soy_miembro ? MessageCircle : Users} onPress={entrar} disabled={ocupado}>
            {salida.soy_miembro ? tr("Abrir el chat") : tr("Entrar en el grupo de mi semana")}
          </Boton>
          <Boton
            variante="texto"
            icon={Share2}
            onPress={() =>
              compartirTexto(
                tr("Salgo por el {ruta} la semana del {fecha}. ¿Alguien más? Nos juntamos en Yagora:", {
                  ruta,
                  fecha: formatFecha(salida.semana),
                }),
              )
            }
          >
            {tr("Buscar compañía para mi semana")}
          </Boton>
        </>
      )}
    </View>
  );
}
