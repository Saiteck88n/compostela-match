import { C, tr } from "@compostela/core";
import { Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { Text, View } from "react-native";
import { avisar } from "@/lib/dialogos";
import { t } from "@/lib/estilo";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { Boton, s } from "./ui";

/** Con el perfil oculto, Descubre sale vacío: se dice por qué y se arregla aquí mismo. */
export function AvisoOculto({ alAparecer }: { alAparecer: () => void }) {
  const { perfil, guardar } = usePerfilSeguro();
  const [ocupado, setOcupado] = useState(false);
  if (perfil.visible) return null;

  async function aparecer() {
    setOcupado(true);
    try {
      const r = await guardar({ ...perfil, visible: true });
      if (r.ok) alAparecer();
      else avisar(tr("No se ha guardado"), r.error);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View style={[s.tarjeta, { gap: 10, marginBottom: 12, borderColor: C.gold, borderWidth: 2 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <EyeOff size={18} color={C.goldDark} />
        <Text style={[t.ayuda, { flex: 1, color: C.text }]}>
          {tr("Estás oculto: nadie te ve en Descubre, y tú tampoco puedes ver a los demás.")}
        </Text>
      </View>
      <Boton variante="oro" icon={Eye} onPress={aparecer} disabled={ocupado}>
        {tr("Volver a aparecer en Descubre")}
      </Boton>
    </View>
  );
}
