// Checks the built site in dist/ after `astro build` and fails the build when something is wrong:
// - size budgets (design doc, "Fit with free hosting") and the Cloudflare free-plan limits;
// - every internal link and asset reference resolves to a file in dist/;
// - canonical and hreflang: each page points at itself, names all three languages and x-default,
//   and the pages it names point back;
// - every page has the Cloudflare Web Analytics beacon and the privacy link in its footer;
// - no visible page text names a folder, a file or a dataset code (sources name the publisher instead).
// Run: node scripts/check-dist.mjs [distDir]
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const dist = path.resolve(process.argv[2] ?? "dist");
const KB = 1024;

// Visitors download compressed HTML, so the main page budget counts gzip. The raw cap keeps the parse and
// memory cost of a page in check on weak phones. Pages whose job is to be long get their own raw cap.
const PAGE = { gzip: 25 * KB, raw: 120 * KB };
const PAGE_RAW_EXCEPTIONS = [
  // Sources and method: every source and caveat, by design one long page (pvillega, 24 November).
  { name: "Sources and method", re: /^\/(metode|es\/metodo|en\/method)\/$/, raw: 100 * KB },
  // Who pages: every stage, offence and country row is rendered at build time so they work without JavaScript.
  { name: "Who", re: /^\/(qui|es\/quien|en\/who)\/[^/]+\/$/, raw: 240 * KB },
];
const BUDGETS = {
  css: 12 * KB, // gzip, one file
  font: 35 * KB, // raw, per file
  pageJs: 15 * KB, // gzip, all scripts a page loads before 3D
  threeChunk: 160 * KB, // gzip, the lazy live renderer
  geometry: 30 * KB, // gzip, per map
  files: 20000, // Cloudflare Workers static assets, free plan
  fileSize: 25 * 1024 * KB, // per file
};
const BEACON = "static.cloudflareinsights.com/beacon.min.js";
const PRIVACY = { ca: "/privacitat/", es: "/es/privacidad/", en: "/en/privacy/" };
// Folder, file and dataset names that must not show in page text.
const LEAKS = [
  /\b(src|data|pipeline|public|dist|scripts|node_modules)\/[\w.-]+/,
  /\b[\w-]+\.(json|csv|xlsx?|ts|py|mjs|parquet|topo)\b/i,
  /\b[a-z0-9]+(_[a-z0-9]+){2,}\b/, // dataset codes such as crim_gen_reg or pad_mdbas_sexe
];

const errors = [];
const fail = (msg) => errors.push(msg);
const gz = (buf) => zlib.gzipSync(buf).length;
const kb = (n) => `${(n / KB).toFixed(1)} KB`;

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else files.push(p);
  }
})(dist);
const rel = (p) => "/" + path.relative(dist, p).split(path.sep).join("/");
const urlOf = (p) => rel(p).replace(/index\.html$/, "");
const exists = new Set(files.map(rel));

// ---------- Hosting limits ----------
if (files.length > BUDGETS.files) fail(`${files.length} files in dist, over the ${BUDGETS.files} the free plan allows`);
for (const f of files) {
  const size = fs.statSync(f).size;
  if (size > BUDGETS.fileSize) fail(`${rel(f)} is ${kb(size)}, over the 25 MiB per file limit`);
}

// ---------- Assets ----------
const assets = files.filter((f) => rel(f).startsWith("/_astro/"));
for (const f of assets.filter((f) => f.endsWith(".css"))) {
  const z = gz(fs.readFileSync(f));
  if (z > BUDGETS.css) fail(`${rel(f)} is ${kb(z)} gzip, over the ${kb(BUDGETS.css)} CSS budget`);
}
if (assets.filter((f) => f.endsWith(".css")).length > 1) fail("more than one stylesheet in _astro/; the site ships one CSS file");
for (const f of files.filter((f) => /\.(woff2?|ttf|otf)$/.test(f) && rel(f).startsWith("/fonts/") && f.endsWith(".woff2"))) {
  const size = fs.statSync(f).size;
  if (size > BUDGETS.font) fail(`${rel(f)} is ${kb(size)}, over the ${kb(BUDGETS.font)} font budget`);
}
for (const f of assets.filter((f) => /\.topo\.[\w-]+\.json$/.test(f))) {
  const z = gz(fs.readFileSync(f));
  if (z > BUDGETS.geometry) fail(`${rel(f)} is ${kb(z)} gzip, over the ${kb(BUDGETS.geometry)} geometry budget`);
}
const live = assets.filter((f) => /\/live\.[\w-]+\.js$/.test(f));
if (!live.length) fail("no live renderer chunk (live.*.js) in _astro/");
const liveSet = new Set(live.map(rel));
let liveGzip = 0;
for (const f of live) liveGzip += gz(fs.readFileSync(f));
if (liveGzip > BUDGETS.threeChunk) fail(`the live 3D chunk is ${kb(liveGzip)} gzip, over ${kb(BUDGETS.threeChunk)}`);

// Static imports of a module, followed transitively, without the lazy dynamic imports.
const jsCache = new Map();
function jsClosure(start) {
  const seen = new Set();
  const stack = [start];
  while (stack.length) {
    const r = stack.pop();
    if (seen.has(r) || !exists.has(r)) continue;
    seen.add(r);
    let src = jsCache.get(r);
    if (src === undefined) jsCache.set(r, (src = fs.readFileSync(path.join(dist, r), "utf8")));
    for (const m of src.matchAll(/(?:^|[;}\s])import\s*(?:[\w${},*\s]+from\s*)?["']([^"']+)["']/g))
      stack.push(path.posix.resolve(path.posix.dirname(r), m[1]));
  }
  return seen;
}

// ---------- Pages ----------
const html = files.filter((f) => f.endsWith(".html"));
const pages = new Map();
for (const f of html) {
  const src = fs.readFileSync(f, "utf8");
  pages.set(urlOf(f), { file: f, src });
}
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const SITE = "https://crimacasa.com";

function resolves(href) {
  const p = decodeURI(href.split(/[?#]/)[0]);
  if (!p) return true;
  if (p.endsWith("/")) return exists.has(p + "index.html");
  return exists.has(p) || exists.has(p + "/index.html");
}

const rawSizes = [];
for (const [url, { file, src }] of pages) {
  const raw = Buffer.byteLength(src);
  const z = gz(Buffer.from(src));
  rawSizes.push([raw, z, url]);
  const exception = PAGE_RAW_EXCEPTIONS.find((e) => e.re.test(url));
  // Fragments the atlas fetches on demand (split panels for one measure) only count their download.
  const fragment = !src.includes("<html");
  const rawCap = exception?.raw ?? PAGE.raw;
  if (raw > rawCap && !fragment) fail(`${url} is ${kb(raw)} raw, over the ${kb(rawCap)} cap${exception ? ` for ${exception.name} pages` : ""}`);
  if (z > PAGE.gzip) fail(`${url} is ${kb(z)} gzip, over the ${kb(PAGE.gzip)} page budget`);

  const tags = src.match(/<(a|link|script|img|source|use|form)\b[^>]*>/g) ?? [];
  // Links and assets.
  for (const t of tags) {
    for (const name of ["href", "src", "srcset", "action"]) {
      let v = attr(t, name);
      if (v == null) continue;
      v = decode(v);
      if (v.startsWith(SITE)) v = v.slice(SITE.length) || "/";
      if (!v.startsWith("/") || v.startsWith("//")) continue;
      if (!resolves(v)) fail(`${url}: link to ${v} does not resolve`);
      if (/^\/[^.]*[^/]$/.test(v.split(/[?#]/)[0]) && !v.startsWith("/_astro/")) fail(`${url}: link to ${v} lacks the trailing slash`);
    }
  }
  // Page JavaScript before 3D: every module script and its static imports, less the lazy live chunk.
  const js = new Set();
  for (const t of tags.filter((t) => t.startsWith("<script") && attr(t, "type") === "module" && attr(t, "src")))
    for (const r of jsClosure(attr(t, "src"))) if (!liveSet.has(r)) js.add(r);
  let jsGzip = 0;
  for (const r of js) jsGzip += gz(Buffer.from(jsCache.get(r)));
  for (const m of src.matchAll(/<script(?![^>]*type="application\/json")(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) jsGzip += gz(Buffer.from(m[1]));
  if (jsGzip > BUDGETS.pageJs) fail(`${url} loads ${kb(jsGzip)} gzip of JavaScript before 3D, over ${kb(BUDGETS.pageJs)}`);

  // Fragments the atlas fetches (the split panels for one measure) are not pages: no shell, no head.
  if (fragment) continue;

  // Shell: analytics and the privacy link.
  const lang = src.match(/<html lang="(\w+)"/)?.[1];
  if (!PRIVACY[lang]) fail(`${url}: <html lang> is ${lang}, not ca, es or en`);
  if (!src.includes(BEACON)) fail(`${url}: no Cloudflare Web Analytics beacon`);
  const footer = src.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? "";
  if (PRIVACY[lang] && !footer.includes(`href="${PRIVACY[lang]}"`)) fail(`${url}: footer has no link to ${PRIVACY[lang]}`);

  // Canonical and hreflang.
  const head = src.slice(0, src.indexOf("</head>"));
  const canonical = head.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
  const noindex = head.includes('name="robots" content="noindex"');
  if (!canonical) {
    if (!noindex) fail(`${url}: no canonical link and not noindex`);
    continue;
  }
  if (canonical !== SITE + url) fail(`${url}: canonical is ${canonical}`);
  const alts = Object.fromEntries([...head.matchAll(/<link rel="alternate" hreflang="([\w-]+)" href="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  for (const l of ["ca", "es", "en", "x-default"]) if (!alts[l]) fail(`${url}: no hreflang ${l}`);
  if (alts[lang] !== canonical) fail(`${url}: hreflang ${lang} is ${alts[lang]}, not the page itself`);
  if (alts["x-default"] && alts["x-default"] !== alts.ca) fail(`${url}: x-default is not the Catalan page`);
  for (const l of ["ca", "es", "en"]) {
    const target = alts[l]?.slice(SITE.length);
    if (!target) continue;
    const other = pages.get(target);
    if (!other) {
      fail(`${url}: hreflang ${l} points at ${target}, which does not exist`);
      continue;
    }
    if (!other.src.includes(`<html lang="${l}"`)) fail(`${url}: hreflang ${l} points at ${target}, which is not in that language`);
    const back = other.src.match(new RegExp(`<link rel="alternate" hreflang="${lang}" href="([^"]*)"`))?.[1];
    if (back !== canonical) fail(`${url}: ${target} does not point back with hreflang ${lang}`);
  }

  // Visible text: no folder, file or dataset names.
  const text = decode(
    src
      .slice(src.indexOf("<body"))
      .replace(/<(script|style|svg|template)\b[\s\S]*?<\/\1>/g, " ")
      .replace(/<[^>]*?\s(aria-label|alt|title)="([^"]*)"[^>]*>/g, " $2 ")
      .replace(/<[^>]+>/g, " "),
  );
  for (const re of LEAKS) {
    const m = text.match(re);
    if (m) fail(`${url}: page text names a folder, file or dataset code: "${m[0]}"`);
  }
}

// ---------- Sitemap and robots.txt ----------
// Every page with a canonical link is in sitemap.xml with all three languages; the 404 page is not.
const sitemapXml = exists.has("/sitemap.xml") ? fs.readFileSync(path.join(dist, "sitemap.xml"), "utf8") : "";
if (!sitemapXml) fail("no sitemap.xml in dist");
else {
  const listed = new Set([...sitemapXml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&")));
  for (const [url, { src }] of pages) {
    const head = src.slice(0, src.indexOf("</head>"));
    const indexable = head.includes('<link rel="canonical"') && !head.includes('name="robots" content="noindex"');
    if (indexable && !listed.has(SITE + url)) fail(`${url} is missing from sitemap.xml`);
    if (!indexable && listed.has(SITE + url)) fail(`${url} is noindex or has no canonical but is in sitemap.xml`);
  }
  const perUrl = sitemapXml.split("<url>").slice(1);
  if (perUrl.some((u) => ["ca", "es", "en", "x-default"].some((l) => !u.includes(`hreflang="${l}"`)))) fail("a sitemap.xml entry lacks one of the hreflang alternates");
}
const robots = exists.has("/robots.txt") ? fs.readFileSync(path.join(dist, "robots.txt"), "utf8") : "";
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) fail("robots.txt does not point to the sitemap");

// ---------- Report ----------
const q = (i, p) => {
  const s = rawSizes.map((r) => r[i]).sort((a, b) => a - b);
  return kb(s[Math.floor(p * (s.length - 1))]);
};
console.log(
  `check-dist: ${pages.size} pages, ${files.length} files. HTML raw median ${q(0, 0.5)}, max ${q(0, 1)}; gzip median ${q(1, 0.5)}, max ${q(1, 1)}. Live 3D chunk ${kb(liveGzip)} gzip.`,
);
if (errors.length) {
  const shown = errors.slice(0, 60);
  console.error(`check-dist: ${errors.length} problem${errors.length > 1 ? "s" : ""}:\n  ` + shown.join("\n  ") + (errors.length > shown.length ? `\n  … and ${errors.length - shown.length} more` : ""));
  process.exit(1);
}
console.log("check-dist: budgets, links, hreflang, analytics, privacy link and page text all pass");
