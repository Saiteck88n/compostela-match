import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { copiaSiSinRed, guardarCopia } from "./sin-conexion";
import { supabase } from "./supabase";

/**
 * Tu plan: Standard (gratis, siempre) o Premium («Pase del Camino»).
 * La app solo lo usa para enseñar u ocultar; lo que se limite de verdad lo
 * comprueba el servidor con `tiene_premium`.
 */
export type Plan = {
  premium: boolean;
  /** Premium gratis por estar en la beta (aún no se cobra). */
  beta: boolean;
  /** Hasta cuándo dura el pase pagado (ISO), si lo hay. */
  hasta: string | null;
};

export const PLAN_STANDARD: Plan = { premium: false, beta: false, hasta: null };

export async function miPlan(sb: SupabaseClient): Promise<Plan> {
  const { data, error } = await sb.rpc("mi_plan");
  if (error || !data) return copiaSiSinRed<Plan>("plan", error) ?? PLAN_STANDARD;
  const d = data as { plan?: string; beta?: boolean; hasta?: string | null };
  const plan: Plan = { premium: d.plan === "premium", beta: d.beta === true, hasta: d.hasta ?? null };
  guardarCopia("plan", plan);
  return plan;
}

/** Plan de la persona con sesión. `null` mientras se carga. */
export function usePlan(): Plan | null {
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    if (!supabase) return;
    let vivo = true;
    miPlan(supabase).then((p) => vivo && setPlan(p));
    return () => {
      vivo = false;
    };
  }, []);
  return supabase ? plan : PLAN_STANDARD;
}
