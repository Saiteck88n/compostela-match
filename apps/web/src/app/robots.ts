import { WEB_PUBLICA } from "@compostela/core";
import type { MetadataRoute } from "next";

// Se genera al compilar (también con la exportación estática de Cloudflare Pages).
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${WEB_PUBLICA}/sitemap.xml` };
}
