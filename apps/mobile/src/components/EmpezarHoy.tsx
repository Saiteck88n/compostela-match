import { hoyISO, puedeEmpezarHoy, tr } from "@compostela/core";
import { Footprints } from "lucide-react-native";
import { useState } from "react";
import { avisar, confirmar } from "@/lib/dialogos";
import { usePerfilSeguro } from "@/lib/perfil-store";
import { Boton } from "./ui";

/** Sale hoy quien no puso fecha o la tenía más tarde. `pedir` es null si no hace falta. */
export function useEmpezarHoy() {
  const { perfil, guardar } = usePerfilSeguro();
  const [ocupado, setOcupado] = useState(false);

  async function aplicar(despues?: () => void) {
    setOcupado(true);
    try {
      const r = await guardar({ ...perfil, fechaInicio: hoyISO() });
      if (r.ok) despues?.();
      else avisar(tr("No se ha guardado"), r.error);
    } finally {
      setOcupado(false);
    }
  }

  function pedir(despues?: () => void) {
    if (ocupado) return;
    confirmar({
      titulo: tr("¿Empiezas hoy?"),
      texto: tr("Tu fecha de salida pasa a ser hoy. También cambia con quién coincides en Descubre."),
      boton: tr("Empiezo hoy"),
      tranquilo: true,
      alAceptar: () => void aplicar(despues),
    });
  }

  return { ocupado, pedir: puedeEmpezarHoy(perfil.fechaInicio, hoyISO()) ? pedir : null };
}

export function EmpezarHoy() {
  const { ocupado, pedir } = useEmpezarHoy();
  if (!pedir) return null;
  return (
    <Boton variante="suave" icon={Footprints} onPress={() => pedir()} disabled={ocupado}>
      {tr("Mi Camino empieza hoy")}
    </Boton>
  );
}
