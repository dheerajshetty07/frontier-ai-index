import type { MetadataRoute } from "next";
import { models, status } from "@/lib/data";
import { LABS } from "@/lib/labs";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/models", "/compare", "/watchlist", "/sources", ...LABS.map((l) => `/labs/${l.id}`), ...models.map((m) => `/models/${m.slug}`)];
  return paths.map((p) => ({ url: SITE + p, lastModified: status.checkedAt }));
}
