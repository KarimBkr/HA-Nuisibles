import { describe, expect, it } from "vitest";
import inventory from "../../content/url-inventory.json";
import { OWN_ROUTES, renderMarkdown, routedEntries } from "@/lib/content";

// Home, contact and the blog index (own routes) and categories (M12) are served elsewhere.
const served = inventory.filter((i) => (i.type === "page" || i.type === "post") && !("redirect" in i) && !OWN_ROUTES.has(i.path.replaceAll("/", "")));

describe("old URLs", () => {
  it("routes every old page and post except the own routes", () => {
    expect(served).toHaveLength(64); // M82: 5 posts are 301-redirected
    // M77 pages written after the import (frontmatter origin "new") have no old URL.
    const added = ["desourisation", ...["bron", "caluire-et-cuire", "venissieux", "vaulx-en-velin", "decines-charpieu"].map((c) => `deratisation-desinsectisation-${c}`)];
    expect(routedEntries().map((e) => `/${e.slug}/`).sort()).toEqual([...served.map((i) => i.path), ...added.map((s) => `/${s}/`)].sort());
  });

  it("rewrites links to the old domain as site-relative", () => {
    const html = renderMarkdown("[a](https://hanuisibles.fr) [b](https://hanuisibles.fr/prix-deratisation/) [c](https://example.org/)");
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/prix-deratisation/"');
    expect(html).toContain('href="https://example.org/"');
  });

  it("redirects links to pages the old site never had", () => {
    const html = renderMarkdown("[a](/deratisation-lyon/) [b](/d%C3%A9ratisation-lyon/) [c](/devis) [d](/prix-deratisation/)");
    expect(html.match(/href="[^"]*"/g)).toEqual(['href="/deratisation-lyon-2/"', 'href="/deratisation-lyon-2/"', 'href="/contact/#mon-devis"', 'href="/prix-deratisation/"']);
  });
});
