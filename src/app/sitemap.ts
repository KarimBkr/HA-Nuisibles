import type { MetadataRoute } from "next";
import { allEntries, lastUpdate } from "@/lib/content";
import { absUrl } from "@/lib/seo";
import { PEST_PAGES, PESTS_HREF, pestHref } from "@/config/pests";
import { SECTOR_PAGES, SECTORS_HREF, sectorHref } from "@/config/sectors";

export const dynamic = "force-static";

// Every indexable page of the static export (the 404 page and the noindex list pages, categories and blog pages 2+, excluded).
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    ...allEntries().filter((e) => !e.noindex).map((e) => (e.slug ? `/${e.slug}/` : "/")),
    "/nos-services/",
    "/rendez-vous/",
    "/zones-d-intervention/",
    "/tarifs/",
    "/a-propos/",
    "/garanties/",
    "/avis/",
    PESTS_HREF,
    ...PEST_PAGES.map((p) => pestHref(p.slug)),
    SECTORS_HREF,
    ...SECTOR_PAGES.map((s) => sectorHref(s.slug)),
  ];
  const modified = new Map(allEntries().map((e) => [e.slug ? `/${e.slug}/` : "/", lastUpdate(e)]));
  // shortcut: pages built from config (hubs, pests, sectors, trust) carry the newest content date; give them their own date if they get a frontmatter.
  const newest = [...modified.values()].filter(Boolean).sort().pop();
  return paths.map((p) => ({ url: absUrl(p), lastModified: modified.get(p) ?? newest }));
}
