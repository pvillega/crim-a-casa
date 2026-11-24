// Cross-file checks the zod schemas cannot make: every id a data file names must exist.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const dir = new URL("./", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, dir), "utf8"));
const ids = (sub: string) => new Set(readdirSync(new URL(`${sub}/`, dir)).map((f) => f.replace(/\.json$/, "")));
const entries = (sub: string) => [...ids(sub)].map((id) => [id, read(`${sub}/${id}.json`)] as const);

const regions = ids("regions");
const sources = ids("sources");
const caveats = ids("caveats");

test("every source and caveat reference exists", () => {
  const missing: string[] = [];
  const need = (set: Set<string>, id: string, where: string) => set.has(id) || missing.push(`${where}: ${id}`);
  for (const [id, r] of entries("regions")) for (const p of r.population) need(sources, p.sourceId, `regions/${id}`);
  for (const [id, list] of entries("observations")) {
    need(regions, id, "observations file name");
    for (const o of list) {
      need(sources, o.sourceId, `observations/${id}`);
      o.caveats.forEach((c: string) => need(caveats, c, `observations/${id}`));
    }
  }
  for (const [id, list] of entries("factors")) {
    need(regions, id, "factors file name");
    for (const f of list) {
      need(sources, f.sourceId, `factors/${id}`);
      f.denominators.forEach((d: { sourceId: string }) => need(sources, d.sourceId, `factors/${id}`));
      f.caveats.forEach((c: string) => need(caveats, c, `factors/${id}`));
    }
  }
  for (const row of read("comparability.json")) row.caveats.forEach((c: string) => need(caveats, c, "comparability.json"));
  assert.deepEqual(missing, []);
});

test("an observation's family matches its source's family", () => {
  for (const [id, list] of entries("observations"))
    for (const o of list) assert.equal(o.family, read(`sources/${o.sourceId}.json`).family, `observations/${id}`);
});

test("regions: parents exist, and slugs are unique per language", () => {
  const seen = new Map<string, string>();
  for (const [id, r] of entries("regions")) {
    assert.equal(r.id, id, `regions/${id}.json: id must equal the file name`);
    if (r.parent) assert.ok(regions.has(r.parent), `regions/${id}: parent ${r.parent}`);
    if (r.map) assert.ok(r.map === id, `regions/${id}: map ids equal the region whose parts they draw`);
    for (const [lang, slug] of Object.entries(r.slug)) {
      const key = `${lang}:${slug}`;
      assert.ok(!seen.has(key), `slug ${key} used by ${seen.get(key)} and ${id}`);
      seen.set(key, id);
    }
  }
});

test("pairs: one tier, home region on the left, no duplicates", () => {
  const pairs: { home: string; twin: string }[] = read("pairs.json");
  assert.equal(new Set(pairs.map((p) => `${p.home}--${p.twin}`)).size, pairs.length);
  for (const p of pairs) {
    // Twins whose region file a wave-1 data thread has not written yet are skipped.
    if (!existsSync(new URL(`regions/${p.twin}.json`, dir))) continue;
    const home = read(`regions/${p.home}.json`);
    const twin = read(`regions/${p.twin}.json`);
    assert.equal(home.role, "home", p.home);
    assert.equal(home.tier, twin.tier, `${p.home} vs ${p.twin}: duels only exist inside a tier`);
  }
});
