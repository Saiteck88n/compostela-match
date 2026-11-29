import { C, tr } from "@compostela/core";
import { Smartphone } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { F, t } from "@/lib/estilo";
import { alCambiarInstalable, consejoInstalar, instalarApp, ocultarConsejoInstalar, puedeInstalar } from "@/lib/instalar-web";
import { Boton } from "./ui";

/** Solo en la web del móvil: cómo instalarla para no tener que entrar cada vez. */
export function ConsejoInstalar() {
  const [consejo, setConsejo] = useState(consejoInstalar);
  const [instalable, setInstalable] = useState(puedeInstalar);
  useEffect(() => alCambiarInstalable(() => setInstalable(puedeInstalar())), []);
  if (!consejo) return null;
  return (
    <View
      accessibilityRole="summary"
      style={{ backgroundColor: C.skySoft, borderRadius: 16, padding: 14, gap: 6, marginBottom: 20 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Smartphone size={16} color={C.skyDark} />
        <Text style={{ fontFamily: F.heavy, fontSize: 14, color: C.skyDark, flex: 1 }}>{consejo.titulo}</Text>
      </View>
      <Text style={[t.cuerpo, { fontSize: 13 }]}>{consejo.texto}</Text>
      {instalable ? (
        <Boton
          variante="oro"
          onPress={async () => {
            if (await instalarApp()) {
              ocultarConsejoInstalar();
              setConsejo(null);
            }
          }}
        >
          {tr("Instalar la app")}
        </Boton>
      ) : null}
      <Boton
        variante="texto"
        style={{ alignSelf: "flex-end" }}
        onPress={() => {
          ocultarConsejoInstalar();
          setConsejo(null);
        }}
      >
        {tr("Entendido")}
      </Boton>
    </View>
  );
}
