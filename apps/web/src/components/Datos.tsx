import { C } from "@/lib/tokens";

/** Datos cortos de una ruta o etapa, como fichas (en vez de unirlos con «·»). */
export function Datos({ datos }: { datos: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2 mt-3" style={{ fontSize: 14, fontWeight: 700 }}>
      {datos.map((d) => (
        <li key={d} className="rounded-full px-3 py-1" style={{ background: C.cardSoft, color: C.text }}>
          {d}
        </li>
      ))}
    </ul>
  );
}
