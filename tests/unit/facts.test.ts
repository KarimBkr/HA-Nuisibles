import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";
import { allEntries, getEntry, posts, priceItems, PRICE_RE } from "@/lib/content";
import { PESTS } from "@/config/services";
import { site } from "@/config/site";
import * as home from "@/config/home";
import reviews from "../../content/reviews.json";
import inventory from "../../content/url-inventory.json";

// Every price and promise shown by the service template must come from the old site (.athanor/docs/OLD_SITE.md).
const OLD = path.resolve(__dirname, "../../.athanor/docs/OLD_SITE.md");
const norm = (s: string) => s.replace(/[\s ]+/g, " ").replace(/ ?€/g, "€").replace(/[*_]/g, "");
const prices = (s: string) => [...s.matchAll(new RegExp(PRICE_RE, "g"))].map((m) => norm(m[0]).trim());

export const servicePages = () => allEntries().filter((e) => ["service", "local", "guide"].includes(e.kind));

describe.skipIf(!fs.existsSync(OLD))("facts", () => {
  const old = fs.existsSync(OLD) ? norm(fs.readFileSync(OLD, "utf8")) : "";

  it("covers the 10 rich service pages of M7", () => {
    const slugs = servicePages().map((e) => e.slug);
    for (const s of ["deratisation-lyon-2", "deratisation-villeurbanne", "entreprise-punaises-de-lit-lyon", "punaise-de-lit-a-villeurbanne", "desinsectisation-lyon-2", "desinsectisation-villeurbanne", "destruction-nid-guepes-frelons", "nid-guepes-frelons-lyon", "nid-guepes-frelons-villeurbanne", "nid-de-guepes-villeurbanne"])
      expect(slugs).toContain(s);
  });

  it("every price on the service pages occurs on the old site", () => {
    const missing: string[] = [];
    for (const e of servicePages()) {
      const shown = [e.description, ...priceItems(e.body).flatMap((i) => [i.label ?? "", i.text])].join("\n");
      for (const p of prices(shown)) if (!old.includes(p)) missing.push(`${e.slug}: ${p}`);
    }
    expect(missing).toEqual([]);
  });

  it("the promises of the key facts occur on the old site", () => {
    for (const p of site.promises) expect(old.toLowerCase()).toContain(p.toLowerCase());
  });

  it("every pest of the services hub links to an existing page of its service", () => {
    for (const p of PESTS) expect(getEntry(p.slug)?.service, p.name).toBe(p.service);
    for (const name of ["Rats", "Souris", "Punaises de lit", "Cafards", "Fourmis", "Guêpes", "Frelons", "Moustiques", "Pigeons", "Chenilles", "désinfection"])
      expect(PESTS.some((p) => p.name.includes(name)), name).toBe(true);
  });

  it("every text of the home page occurs on the old site, and its hero image is ≤150 KB", () => {
    const loose = (t: string) => norm(t).replace(/[’‘]/g, "'").replace(/[«»"]/g, "").replace(/\s+/g, " ").trim().toLowerCase(); // case-insensitive: titles may be re-cased (client, 2026-11-01)
    const oldLoose = loose(old);
    const texts: string[] = [];
    const walk = (v: unknown, key = "") => {
      if (typeof v === "string") { if (!/^(image|href)$/.test(key) && !v.startsWith("/")) texts.push(v); }
      else if (Array.isArray(v)) v.forEach((x) => walk(x));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
    };
    // rating: 42 reviews come from the client (Google profile, 2026-11-25), not the old site's 16 — checked on its own.
    expect(reviews.rating).toEqual({ count: "42 avis Google" });
    walk({ ...home, prices: undefined, reviews: { title: reviews.title, items: reviews.items } }); // not reviews._comment (editor's note)
    expect(texts.length).toBeGreaterThan(20);
    expect(texts.filter((t) => !oldLoose.includes(loose(t)))).toEqual([]);
    expect(fs.statSync(path.resolve(__dirname, "../../public", home.hero.image.slice(1))).size).toBeLessThanOrEqual(150 * 1024);
  });

  it("priceItems keeps table rows and labels short price lines", () => {
    const md = "| Offre | Prix |\n|---|---|\n| **Petit logement** | 150 – 250 € |\n\nVapeur seule\n\n500 € HT\n\nUn long paragraphe sans prix.";
    expect(priceItems(md)).toEqual([{ label: "Petit logement", text: "150 – 250 €" }, { label: "Vapeur seule", text: "500 € HT" }]);
  });
});

// Text rework (M11–M13): each file of content/archive/<type>s/ is the imported body of an entry rewritten since.
// The new body keeps every fact of the old one and adds none.
const ARCHIVE = path.resolve(__dirname, "../../content/archive");
// M82: archives of articles merged into another page and 301-redirected (vercel.json) have no live entry any more.
const REDIRECTED = new Set(inventory.filter((i) => "redirect" in i).map((i) => i.path.replace(/\//g, "")));
const REDIRECT_TO = new Map(inventory.flatMap((i) => ("redirect" in i ? [[i.path, i.redirect as string]] : [])));
const archived = () =>
  ["pages", "posts"].flatMap((dir) => {
    const d = path.join(ARCHIVE, dir);
    if (!fs.existsSync(d)) return [];
    return fs.readdirSync(d).filter((f) => !REDIRECTED.has(f.replace(/\.md$/, ""))).map((f) => {
      return { slug: f.replace(/\.md$/, ""), old: matter(fs.readFileSync(path.join(d, f), "utf8")).content };
    });
  });
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘]/g, "'").toLowerCase();
const prose = (md: string) => md.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/<[^>]+>/g, " ");
const numbers = (md: string) => new Set([...prose(md).matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0].replace(".", ",")));
const links = (md: string) => new Set([...md.matchAll(/\]\((\/[^)\s#]*)/g)].map((m) => m[1].replace(/\/?$/, "/")));
// Capitalised words not opening a sentence, line, heading or list item: cities, quartiers, names.
const names = (md: string) =>
  prose(md)
    .split(/(?<=[.!?:…])\s+|\n+/)
    .map((s) => s.replace(/^[\s#>*_\-–—+|«"(\[\d.)]+/, ""))
    .flatMap((s) => [...s.slice(s.search(/\s/) + 1 || s.length).matchAll(/(?<![\p{L}'’-])\p{Lu}[\p{L}'’-]+/gu)].map((m) => m[0]));
const STOP = new Set("avec dans pour votre vous nous notre nos sont tout tous toute toutes comment quels quelles quelle quel faire leur leurs entre chez apres avant plus sans cette comme".split(" "));
const keywords = (h: string) => fold(h).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w));
const headings = (md: string, level: RegExp) => md.split("\n").filter((l) => level.test(l)).map((l) => l.replace(/^#+\s*/, ""));

describe.skipIf(!fs.existsSync(OLD))("text rework", () => {
  const oldSite = fold(fs.existsSync(OLD) ? fs.readFileSync(OLD, "utf8") : "");

  it("covers at least the 10 main service pages", () => {
    expect(archived().length).toBeGreaterThanOrEqual(10);
    for (const { slug } of archived()) expect(getEntry(slug), slug).toBeDefined();
  });

  // Opening hours aligned on src/config/site.ts: client decision 2026-11-01, Mon–Sat 9h–18h, Sunday emergencies +50 % (REQUEST.md).
  const RECONCILED_HOURS = new Set([
    ...["contact", "desinsectisation-lyon-2", "nuisibles-villeurbanne", "nid-guepes-frelons-villeurbanne"].flatMap((s) => [`${s}: lost 20`, `${s}: added 50`]),
    "contact: lost 6", "desinsectisation-lyon-2: lost 8", "desinsectisation-lyon-2: added 9", "desinsectisation-lyon-2: added 18", "nuisibles-villeurbanne: lost 8",
    "nid-guepes-frelons-villeurbanne: lost 8", "nid-guepes-frelons-villeurbanne: added 9", "nid-guepes-frelons-villeurbanne: added 18",
  ]);
  // Client consistency points (T5, 2026-11-02): brand « HA Nuisibles » (the « 3 » of « 3D » goes), one promise « sous 24h », hours 9h–18h.
  for (const s of ["comment-eloigner-les-moustiques", "comment-faire-fuir-les-pigeons", "comment-se-debarrasser-des-fourmis", "contact",
    "depigeonnage-tarif", "guide-cafards-blattes", "peut-on-laisser-un-nid-de-guepes"]) RECONCILED_HOURS.add(`${s}: lost 3`);
  for (const d of ["depigeonnage: lost 48", "depigeonnage: added 24", "deratisation-lyon-2: added 18", "deratisation-lyon-2: added 50",
    "deratisation-villeurbanne: lost 2"]) RECONCILED_HOURS.add(d);
  // Price lists aligned on the official grid « Tarifs 2026 » (M60, .athanor/docs/TARIFFS_AUDIT.md; same amounts as « novembre 2025 »).
  // 2026-11-30: the old « 4,9 » average rating of tarif-desinsectisation-cafard-2026 is removed (no average rating until the client gives one).
  // M82 merges: numbers that come from the merged (removed) article, see content/archive/posts/guide-cafards-blattes-elimination.md and meilleur-deratisueur-…
  for (const d of ["15", "90", "12", "16", "20", "25", "35", "30"]) RECONCILED_HOURS.add(`guide-cafards-blattes: added ${d}`);
  for (const d of ["8", "22", "40", "0,4"]) RECONCILED_HOURS.add(`meilleure-deratisation-villeurbanne: added ${d}`);
  for (const d of ["deratisation-lyon-2: added 70", "tarif-desinsectisation-lyon: lost 600", "tarif-desinsectisation-lyon: added 450"]) RECONCILED_HOURS.add(d);
  // M62 (D-I2): prose prices rewritten on the grid (amounts, « + déplacement 70 € », « surface < 80 m² », « Tarifs novembre 2025 »).
  for (const [slug, lost, added] of [
    ["deratisation-villeurbanne", "195 180", ""], ["destruction-nid-guepes-frelons", "", "70"], ["nid-guepes-frelons-lyon", "", "70"],
    ["prix-deratisation", "120 350", ""], ["prix-traitement-punaise-de-lit", "8 25 35 660", ""], ["punaise-de-lit-a-villeurbanne", "190", ""],
    ["tarif-desinsectisation-cafard-2026", "180 40 4,9", "2025"], ["tarif-desinsectisation-lyon", "50 170 129", "110 80 90 150"],
    ["tarif-societe-de-desinfection", "500 100 10", ""], ["avis-eradication-nuisibles-deratisation-lyon", "180 120 350", "20 70"],
    ["insectes-appartement-lyon", "130", "110 150 70"], ["meilleure-deratisation-villeurbanne", "150 350 250", "20 10 70"],
    ["rats-combles-elimination-infestation-reelle", "450", "70"],
    // M75 critic: the unsourced « 4.8/5 » and « +2 000 logements » strip became the real Google rating (16 reviews) and the real hours.
    ["prix-traitement-punaise-de-lit", "4,8 000", "9 18"],
    // Client, 2026-11-25: the Google profile has 42 reviews (replaces the 16 of the old site; no average rating shown).
    ["prix-traitement-punaise-de-lit", "", "42"],
    // M79: the guêpes price page said the forfait included travel; the grid (tariffs.ts) adds « déplacement 70 € ».
    ["tarif-destruction-nid-de-guepes", "", "70"],
    // Host moved from Hostinger to Vercel (client, 2026-11-15): the host address changes in the legal notice and the privacy policy.
    ...["mentions-legales", "confidentalite"].map((s) => [s, "61 6023", "440 4133 91723"]),
  ]) for (const [kind, xs] of [["lost", lost], ["added", added]]) for (const x of xs.split(" ").filter(Boolean)) RECONCILED_HOURS.add(`${slug}: ${kind} ${x}`);
  it("keeps every number, price, phone and internal link of the old body and adds none", () => {
    const diffs: string[] = [];
    for (const { slug, old } of archived()) {
      // M60: the rendered body swaps € tables for the official grid (alignPrices); the rework is judged on the Markdown file itself.
      const file = ["pages", "posts"].map((d) => path.resolve(__dirname, `../../content/${d}/${slug}.md`)).find((f) => fs.existsSync(f))!;
      const body = matter(fs.readFileSync(file, "utf8")).content;
      const [o, n] = [numbers(old), numbers(body)];
      for (const x of o) if (!n.has(x)) diffs.push(`${slug}: lost ${x}`);
      for (const x of n) if (!o.has(x)) diffs.push(`${slug}: added ${x}`);
      const nl = links(body);
      for (const l of links(old)) if (!nl.has(REDIRECT_TO.get(l) ?? l)) diffs.push(`${slug}: lost link ${l}`);
    }
    expect(diffs.filter((d) => !RECONCILED_HOURS.has(d))).toEqual([]);
  });

  it("names no city, quartier or proper noun absent from the old site", () => {
    const added: string[] = [];
    for (const { slug } of archived())
      for (const w of new Set(names(getEntry(slug)!.body))) if (!oldSite.includes(fold(w))) added.push(`${slug}: ${w}`);
    // M29: the privacy policy now lists the real third-party services (Web3Forms, Plausible) in a table.
    const PRIVACY_LIST = new Set(["Forms", "Plausible", "Déposer", "Afficher"].map((w) => `confidentalite: ${w}`));
    // Host moved to Vercel (client, 2026-11-15): its name and address are new proper nouns.
    for (const a of ["confidentalite: Vercel", ...["confidentalite", "mentions-legales"].flatMap((s) => [`${s}: Barranca`, `${s}: Covina`])]) PRIVACY_LIST.add(a);
    expect(added.filter((a) => !PRIVACY_LIST.has(a))).toEqual([]);
  });

  it("keeps at least 90 % of the old H2 topics as headings", () => {
    const low: string[] = [];
    for (const { slug, old } of archived()) {
      const now = headings(getEntry(slug)!.body, /^#{2,4}\s/).map((h) => new Set(keywords(h)));
      const topics = headings(old, /^##\s/).map(keywords).filter((k) => k.length);
      const kept = topics.filter((k) => now.some((h) => k.filter((w) => h.has(w)).length >= Math.ceil(k.length / 2)));
      if (kept.length < 0.9 * topics.length) low.push(`${slug}: ${kept.length}/${topics.length}`);
    }
    expect(low).toEqual([]);
  });

  it("is a rework: short paragraphs and at least one list per page", () => {
    const bad: string[] = [];
    for (const { slug } of archived()) {
      const { body, kind } = getEntry(slug)!;
      const paras = body.split(/\n\s*\n/).filter((p) => !/^\s*([#|>!-]|\d+\.|\*\s)/.test(p));
      const long = paras.filter((p) => p.split(/\s+/).length > 90);
      // Legal pages are only reformatted (M12): no list required.
      if (long.length || (kind !== "legal" && !/^\s*(-|\*|\d+\.)\s/m.test(body))) bad.push(`${slug}: ${long.length} long paragraphs`);
    }
    expect(bad).toEqual([]);
  });

  it("every post links to at least one service page in its body", () => {
    const servicePages = new Set(allEntries().filter((e) => e.type === "page" && e.service).map((e) => `/${e.slug}/`));
    servicePages.add("/nos-services/");
    const none = posts().filter((p) => ![...links(p.body)].some((l) => servicePages.has(l))).map((p) => p.slug);
    expect(none).toEqual([]);
  });
});

// M75 critic: three old-site pages dialled 07 64 64 46 91, and the price page showed unsourced stats.
describe("published claims", () => {
  const files = ["pages", "posts"].flatMap((d) => fs.readdirSync(path.join("content", d)).filter((f) => f.endsWith(".md")).map((f) => path.join("content", d, f)));
  const text = (f: string) => fs.readFileSync(f, "utf8");
  it("every tel: link dials the site phone", () => {
    const wrong = files.flatMap((f) => [...text(f).matchAll(/tel:([+\d]+)/g)].filter((m) => m[1] !== site.phone.tel).map((m) => `${f} ${m[1]}`));
    expect(wrong).toEqual([]);
  });
  it("no unsourced satisfaction score, volume or trend figure", () => {
    const bad = files.filter((f) => /4[.,]8\/5|\+2 000|augmenté de \d+ ?%|partout en France, avec/.test(text(f)));
    expect(bad).toEqual([]);
  });
});
