import { tr, trServidor, type CuentasGrupo, type Gasto } from "@compostela/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ErrorGrupo } from "./grupos-remoto";

/** Gastos del grupo: quién puede verlos, apuntarlos y borrarlos lo decide la base de datos. */

function fallo(error: { code?: string; message?: string }, porDefecto: string): never {
  if (error.code === "P0001" && error.message) throw new ErrorGrupo(trServidor(error.message));
  if (error.code === "42501") throw new ErrorGrupo(tr("Ya no puedes cambiar los gastos de este grupo."));
  // Alguien ha salido del grupo mientras se rellenaba.
  if (error.code === "23514") throw new ErrorGrupo(tr("Revisa los datos: puede que alguien haya salido del grupo."));
  throw new ErrorGrupo(porDefecto);
}

export async function leerGastos(sb: SupabaseClient, grupo: number): Promise<CuentasGrupo> {
  const { data, error } = await sb.rpc("gastos_grupo", { p_grupo: grupo });
  if (error) fallo(error, tr("No se han podido cargar los gastos."));
  return data as CuentasGrupo;
}

export async function apuntarGasto(sb: SupabaseClient, grupo: number, g: Pick<Gasto, "tipo" | "centimos" | "paga" | "partes"> & { concepto: string }) {
  const { error } = await sb.rpc("apuntar_gasto", {
    p_grupo: grupo,
    p_tipo: g.tipo,
    p_concepto: g.concepto,
    p_centimos: g.centimos,
    p_paga: g.paga,
    p_cuentas: g.partes.map((p) => p.cuenta),
    p_partes: g.partes.map((p) => p.centimos),
  });
  if (error) fallo(error, tr("No se ha podido apuntar. Inténtalo de nuevo."));
}

export async function borrarGasto(sb: SupabaseClient, gasto: number) {
  const { error } = await sb.rpc("borrar_gasto", { p_gasto: gasto });
  if (error) fallo(error, tr("No se ha podido borrar. Inténtalo de nuevo."));
}
