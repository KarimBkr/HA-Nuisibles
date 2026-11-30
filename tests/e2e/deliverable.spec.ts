import fs from "node:fs";
import path from "node:path";
import { test, expect, MOBILE } from "./serve";

// Runs only against the delivery folder: SERVE_ROOT=deliverable npx playwright test deliverable
const ROOT = path.resolve(__dirname, "../../deliverable");
test.skip(process.env.SERVE_ROOT !== "deliverable", "delivery folder check only");

test("deliverable: Apache config and the real form key", () => {
  const htaccess = fs.readFileSync(path.join(ROOT, ".htaccess"), "utf8");
  expect(htaccess).toContain("ErrorDocument 404 /404.html");
  const js = fs.readdirSync(path.join(ROOT, "_next/static/chunks"), { recursive: true })
    .map((f) => path.join(ROOT, "_next/static/chunks", String(f)))
    .filter((f) => f.endsWith(".js"))
    .map((f) => fs.readFileSync(f, "utf8")).join("");
  expect(js).not.toContain("check-placeholder-key");
});

test("deliverable: sitemap clean and every 301 resolves (vercel.json and .htaccess)", () => {
  const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
  const locs = [...sitemap.matchAll(/<loc>https:\/\/www\.ha-nuisibles\.fr([^<]*)<\/loc>/g)].map((m) => m[1]);
  expect(locs.length).toBeGreaterThan(50);
  expect(locs.filter((u) => /\/category\/|\/page\/\d+/.test(u))).toEqual([]);
  const htaccess = fs.readFileSync(path.join(ROOT, ".htaccess"), "utf8");
  const redirects: { source: string; destination: string; permanent: boolean }[] =
    JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../vercel.json"), "utf8")).redirects;
  expect(redirects.length).toBe(10);
  for (const r of redirects) {
    expect(r.permanent).toBe(true);
    expect(fs.existsSync(path.join(ROOT, r.destination, "index.html"))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, r.source, "index.html"))).toBe(false);
    expect(locs).not.toContain(r.source.replace(/\/?$/, "/"));
    const slug = r.source.replace(/^\/|\/$/g, "");
    expect(htaccess).toContain(`RewriteRule ^${slug}/?$ ${r.destination} [L,R=301]`);
  }
});

for (const [url, h1] of [
  ["/", /Dératisation et désinsectisation à Lyon/],
  ["/deratisation-lyon-2/", /Dératisation à Lyon/],
  ["/rendez-vous/", /Prendre rendez-vous en ligne/],
  ["/contact/", /Contactez HA Nuisibles/],
] as const) {
  test(`deliverable: ${url} renders`, async ({ page }) => {
    await page.setViewportSize(MOBILE);
    const res = await page.goto(url);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveText(h1);
    await expect(page.locator('a[href="tel:+33764464691"]').first()).toBeAttached();
  });
}
