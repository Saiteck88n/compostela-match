import {
  C,
  MAX_CONCEPTO,
  comoSaldar,
  formatFecha,
  hoyISO,
  leerImporte,
  repartir,
  saldos,
  textoImporte,
  tr,
  type CuentasGrupo,
} from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HandCoins, Plus, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { avisar, confirmar } from "@/lib/dialogos";
import { F, t } from "@/lib/estilo";
import { anularGasto, apuntarGasto, leerGastos, type GastoNuevo } from "@/lib/gastos-remoto";
import { ErrorGrupo } from "@/lib/grupos-remoto";
import { Boton, Campo, Chip, Fila, s } from "./ui";

const mensaje = (e: unknown) => (e instanceof ErrorGrupo ? e.message : tr("Inténtalo de nuevo."));

/** Cuentas del grupo: quién ha pagado qué y cómo quedar en paz. No mueve dinero. */
export function GastosGrupo({ sb, grupo, soloLeer }: { sb: SupabaseClient; grupo: number; soloLeer: boolean }) {
  const [cuentas, setCuentas] = useState<CuentasGrupo | null>(null);
  const [error, setError] = useState("");
  const [recarga, setRecarga] = useState(0);
  const [apuntando, setApuntando] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    leerGastos(sb, grupo)
      .then((c) => {
        if (!vivo) return;
        setCuentas(c);
        setError("");
      })
      .catch((e) => vivo && setError(mensaje(e)));
    return () => {
      vivo = false;
    };
  }, [sb, grupo, recarga]);

  /** Hace el cambio y vuelve a leer. Devuelve si ha ido bien. */
  async function hacer(accion: () => Promise<void>): Promise<boolean> {
    if (ocupado) return false;
    setOcupado(true);
    try {
      await accion();
      return true;
    } catch (e) {
      avisar(tr("No se ha guardado"), mensaje(e));
      return false;
    } finally {
      setOcupado(false);
      setRecarga((n) => n + 1);
    }
  }

  if (!cuentas) {
    return (
      <View style={{ padding: 16, gap: 10 }}>
        <Text style={[t.ayuda, error ? { color: C.coral } : null]}>{error || tr("Cargando…")}</Text>
        {error ? <Boton variante="suave" onPress={() => setRecarga((n) => n + 1)}>{tr("Reintentar")}</Boton> : null}
      </View>
    );
  }

  const yo = cuentas.personas.find((p) => p.yo)?.id;
  const nombre = (id: number) => {
    const i = cuentas.personas.findIndex((p) => p.id === id);
    const p = cuentas.personas[i];
    return p?.yo ? tr("Tú") : (p?.nombre ?? tr("Peregrino {n}", { n: i + 1 }));
  };
  const saldo = saldos(cuentas);
  const pagos = comoSaldar(saldo);
  const mio = yo === undefined ? 0 : (saldo.get(yo) ?? 0);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {error ? <Text style={[t.ayuda, { color: C.coral }]}>{error}</Text> : null}

      <View style={[s.tarjeta, { gap: 10 }]}>
        <Text style={{ fontFamily: F.display, fontSize: 20, color: mio < 0 ? C.coral : C.text }}>
          {mio > 0
            ? tr("Te deben {importe}", { importe: textoImporte(mio) })
            : mio < 0
              ? tr("Debes {importe}", { importe: textoImporte(-mio) })
              : tr("Estás en paz")}
        </Text>
        {pagos.length > 0 && <Text style={t.etiqueta}>{tr("PARA QUEDAR EN PAZ")}</Text>}
        {pagos.map((p) => (
          <View key={`${p.de}-${p.a}`} style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Text style={[t.cuerpo, { flex: 1 }]}>
                {nombre(p.de)} → {nombre(p.a)}
              </Text>
              <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text }}>{textoImporte(p.centimos)}</Text>
            </View>
            {!soloLeer && (p.de === yo || p.a === yo) && (
              <Boton
                variante="suave"
                icon={HandCoins}
                disabled={ocupado}
                onPress={() =>
                  confirmar({
                    titulo: tr("¿Ya está pagado?"),
                    texto: tr("Se apunta este pago: {de} → {a}, {importe}. El dinero os lo pasáis por vuestra cuenta.", {
                      de: nombre(p.de),
                      a: nombre(p.a),
                      importe: textoImporte(p.centimos),
                    }),
                    boton: tr("Sí, apuntarlo"),
                    alAceptar: () =>
                      void hacer(() =>
                        apuntarGasto(sb, grupo, cuentas.version, { tipo: "pago", concepto: "", centimos: p.centimos, paga: p.de, partes: [{ cuenta: p.a, centimos: p.centimos }] }),
                      ),
                  })
                }
              >
                {tr("Ya está pagado")}
              </Boton>
            )}
          </View>
        ))}
        <Text style={[t.ayuda, { fontSize: 12.5 }]}>{tr("Solo son cuentas: Yagora no mueve dinero. Las ve todo el grupo.")}</Text>
      </View>

      {soloLeer ? null : apuntando ? (
        <NuevoGasto
          cuentas={cuentas}
          nombre={nombre}
          ocupado={ocupado}
          alCancelar={() => setApuntando(false)}
          alApuntar={async (g) => {
            if (await hacer(() => apuntarGasto(sb, grupo, cuentas.version, g))) setApuntando(false);
          }}
        />
      ) : (
        <Boton variante="oro" icon={Plus} onPress={() => setApuntando(true)}>
          {tr("Apuntar un gasto")}
        </Boton>
      )}

      {cuentas.gastos.length === 0 ? (
        <Text style={[t.ayuda, { textAlign: "center" }]}>{tr("Aún no hay gastos. Apunta la cena, la compra o el taxi y se reparte solo.")}</Text>
      ) : (
        cuentas.gastos.map((g) => {
          const titulo = g.tipo === "pago" ? `${nombre(g.paga)} → ${nombre(g.partes[0].cuenta)}` : (g.concepto ?? tr("Gasto"));
          const mia = g.partes.find((p) => p.cuenta === yo)?.centimos ?? 0;
          return (
            <View key={g.id} style={[s.tarjeta, { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 }, g.anulado && { opacity: 0.7 }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text }}>{titulo}</Text>
                <Text style={[t.ayuda, { fontSize: 12.5 }]}>
                  {formatFecha(hoyISO(new Date(g.fecha)))} ·{" "}
                  {g.tipo === "pago"
                    ? tr("Dinero devuelto")
                    : g.paga === yo
                      ? tr("Pagaste tú, entre {n}", { n: g.partes.length })
                      : tr("Pagó {nombre}, entre {n}", { nombre: nombre(g.paga), n: g.partes.length })}
                  {g.tipo === "gasto" && mia > 0 ? ` · ${tr("tu parte: {importe}", { importe: textoImporte(mia) })}` : ""}
                </Text>
                {g.anulado ? (
                  <Text style={[t.ayuda, { fontSize: 12.5, color: C.coral }]}>
                    {g.anulado_por ? tr("No cuenta: lo quitó {nombre}", { nombre: g.anulado_por }) : tr("No cuenta: se ha quitado")}
                  </Text>
                ) : (
                  g.autor && !g.lo_apunte_yo && <Text style={[t.ayuda, { fontSize: 12.5 }]}>{tr("Lo apuntó {nombre}", { nombre: g.autor })}</Text>
                )}
              </View>
              <Text style={{ fontFamily: F.heavy, fontSize: 15, color: C.text, textDecorationLine: g.anulado ? "line-through" : "none" }}>{textoImporte(g.centimos)}</Text>
              {g.puedo_anular && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr("Quitar {nombre}", { nombre: titulo })}
                  disabled={ocupado}
                  onPress={() =>
                    confirmar({
                      titulo: tr("¿Quitar este apunte?"),
                      texto: tr("Deja de contar y todo el grupo verá que lo has quitado."),
                      boton: tr("Quitar"),
                      alAceptar: () => void hacer(() => anularGasto(sb, g.id)),
                    })
                  }
                  style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
                >
                  <Trash2 size={17} color={C.textDim} />
                </Pressable>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

function NuevoGasto({
  cuentas,
  nombre,
  ocupado,
  alCancelar,
  alApuntar,
}: {
  cuentas: CuentasGrupo;
  nombre: (id: number) => string;
  ocupado: boolean;
  alCancelar: () => void;
  alApuntar: (g: GastoNuevo) => void;
}) {
  const dentro = cuentas.personas.filter((p) => p.dentro);
  const [concepto, setConcepto] = useState("");
  const [importe, setImporte] = useState("");
  const [pagaElegida, setPaga] = useState(dentro.find((p) => p.yo)?.id ?? 0);
  const [entreElegido, setEntre] = useState(dentro.map((p) => p.id));
  // Alguien puede salir del grupo mientras se rellena.
  const sigue = (id: number) => dentro.some((p) => p.id === id);
  const paga = sigue(pagaElegida) ? pagaElegida : (dentro.find((p) => p.yo)?.id ?? 0);
  const entre = entreElegido.filter(sigue);
  const centimos = leerImporte(importe);
  const partes = centimos === null ? [] : repartir(centimos, entre);
  const listo = concepto.trim() !== "" && centimos !== null && entre.length > 0;

  return (
    <View style={[s.tarjeta, { gap: 12 }]}>
      <Text style={t.etiqueta}>{tr("QUÉ HABÉIS PAGADO")}</Text>
      <Campo value={concepto} onChangeText={setConcepto} maxLength={MAX_CONCEPTO} placeholder={tr("Por ejemplo, cena en Sarria")} accessibilityLabel={tr("Concepto")} />
      <Campo value={importe} onChangeText={setImporte} maxLength={9} keyboardType="decimal-pad" placeholder={tr("Importe en euros")} accessibilityLabel={tr("Importe en euros")} />
      {importe.trim() !== "" && centimos === null && (
        <Text style={[t.ayuda, { color: C.coral }]}>{tr("Escribe un importe como 12,50 (hasta 10.000 €).")}</Text>
      )}
      <Text style={t.etiqueta}>{tr("QUIÉN HA PAGADO")}</Text>
      <Fila>
        {dentro.map((p) => (
          <Chip key={p.id} active={paga === p.id} onPress={() => setPaga(p.id)}>
            {nombre(p.id)}
          </Chip>
        ))}
      </Fila>
      <Text style={t.etiqueta}>{tr("ENTRE QUIÉNES SE REPARTE")}</Text>
      <Fila>
        {dentro.map((p) => (
          <Chip key={p.id} active={entre.includes(p.id)} onPress={() => setEntre((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))}>
            {nombre(p.id)}
          </Chip>
        ))}
      </Fila>
      {partes.length > 0 && (
        <Text style={t.ayuda}>{tr("Tocan a {importe} por persona.", { importe: textoImporte(Math.round(centimos! / entre.length)) })}</Text>
      )}
      <Fila>
        <Boton variante="oro" disabled={!listo || ocupado} onPress={() => alApuntar({ tipo: "gasto", concepto: concepto.trim(), centimos: centimos!, paga, partes })}>
          {tr("Apuntar")}
        </Boton>
        <Boton variante="texto" onPress={alCancelar}>
          {tr("Cancelar")}
        </Boton>
      </Fila>
    </View>
  );
}
