// Astro integration: after the build, writes dist/sitemap.xml from the pages themselves. Every page with a
// canonical link is listed with its hreflang alternates (ca, es, en, x-default), exactly as its <head> names
// them, so the sitemap cannot drift from the routes. Pages without a canonical (the 404 page) and the split
// panel fragments the atlas fetches are left out. public/robots.txt points crawlers here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function sitemapXml(dist) {
  const entries = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".html")) {
        const src = fs.readFileSync(p, "utf8");
        const head = src.slice(0, src.indexOf("</head>"));
        const canonical = head.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
        if (!canonical || head.includes('name="robots" content="noindex"')) continue;
        const alts = [...head.matchAll(/<link rel="alternate" hreflang="([\w-]+)" href="([^"]*)"/g)].map((m) => [m[1], m[2]]);
        entries.push({ canonical, alts });
      }
    }
  })(dist);
  entries.sort((a, b) => a.canonical.localeCompare(b.canonical));
  const urls = entries.map(
    ({ canonical, alts }) =>
      `<url><loc>${esc(canonical)}</loc>${alts.map(([l, h]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(h)}"/>`).join("")}</url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}

export default function sitemap() {
  return {
    name: "crimacasa-sitemap",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        const xml = sitemapXml(dist);
        fs.writeFileSync(path.join(dist, "sitemap.xml"), xml);
        logger.info(`sitemap.xml: ${(xml.match(/<url>/g) ?? []).length} pages`);
      },
    },
  };
}
