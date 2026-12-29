import { LOGO } from "@compostela/core";
// Símbolo de Yagora: dos caminos que se unen y siguen juntos hacia la flecha
// amarilla. Mismo dibujo que docs/marca/yagora-icono.svg.
export function Simbolo({ tam = 32 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 1024 1024" aria-hidden="true" focusable="false">
      <rect width="1024" height="1024" rx="230" fill={LOGO.fondo} />
      <g fill="none" stroke={LOGO.flecha} strokeWidth="96" strokeLinecap="round" strokeLinejoin="round">
        <path d="M318 296 Q 410 386 512 498" />
        <path d="M512 498 Q 506 616 512 736" />
        <path d="M512 498 Q 600 396 690 298" />
        <path d="M552 294 L700 288 L708 436" />
      </g>
    </svg>
  );
}
