/** Datos estructurados (schema.org): explican a buscadores e IA qué es la página. */
export function Ficha({ datos }: { datos: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }} />;
}
