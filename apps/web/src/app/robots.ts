import { WEB_PUBLICA } from "@compostela/core";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${WEB_PUBLICA}/sitemap.xml` };
}
