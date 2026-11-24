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

// A split is the factor entries of one region that share stage, year, basis, measure and numerator.unit.
interface SplitEntry {
  stage: string;
  year: number;
  basis: string;
  group: string;
  parent?: string;
  measure?: string;
  numerator: { count: number; total: number; unit: string; unknownShare: number | null } | null;
  denominators: unknown[];
}
const knownGroups = new Set([
  ...["nationals", "foreign", "africa", "americas", "asia", "europe", "oceania", "other", "foreign-residents"],
  ...["asylum", "non-residents", "protected", "illegal-stay", "other-legal-stay", "native-background"],
  ...["first-generation", "second-generation"],
]);
// Neither a fixed group nor a country code: a name from before the split design, such as "morocco".
const isLegacy = (g: string) => !knownGroups.has(g) && !/^[a-z]{2}$/.test(g);

/** Problems with one region's splits. Splits written before the split design (no nationals, no parent) only get the shared-total check. */
function splitProblems(list: SplitEntry[]): string[] {
  const problems: string[] = [];
  const splits = new Map<string, SplitEntry[]>();
  for (const e of list) {
    if (e.group === "non-residents" && e.denominators.length > 0) problems.push(`${e.stage} ${e.year}: non-residents must have no denominators`);
    if (!e.numerator) continue;
    const key = [e.stage, e.year, e.basis, e.measure ?? "all", e.numerator.unit].join(" ");
    splits.set(key, [...(splits.get(key) ?? []), e]);
  }
  for (const [key, split] of splits) {
    const totals = new Set(split.map((e) => e.numerator!.total));
    if (totals.size > 1) problems.push(`${key}: entries must share one numerator.total, found ${[...totals].join(", ")}`);
    const groups = split.map((e) => e.group);
    if (new Set(groups).size < groups.length) problems.push(`${key}: a group appears twice`);
    const designed = split.some((e) => e.parent || e.group === "nationals" || e.group === "native-background");
    if (!designed) continue;
    const legacy = groups.filter(isLegacy);
    if (legacy.length) problems.push(`${key}: legacy groups in a split: ${legacy.join(", ")}`);
    const count = new Map(split.map((e) => [e.group, e.numerator!.count]));
    const { total, unknownShare } = split[0].numerator!;
    if (new Set(split.map((e) => e.numerator!.unknownShare)).size > 1) problems.push(`${key}: entries must share one unknownShare`);
    const top = split.filter((e) => !e.parent).reduce((s, e) => s + e.numerator!.count, 0);
    const known = total * (1 - (unknownShare ?? 0));
    if (Math.abs(top - known) > Math.max(1, total * 0.001))
      problems.push(`${key}: top-level groups add up to ${top}, expected ${Math.round(known)} (total less the unknown share)`);
    const children = new Map<string, number>();
    for (const e of split) if (e.parent) children.set(e.parent, (children.get(e.parent) ?? 0) + e.numerator!.count);
    for (const [parent, sum] of children) {
      if (!count.has(parent)) problems.push(`${key}: parent ${parent} is not in the split`);
      else if (sum > count.get(parent)!) problems.push(`${key}: children of ${parent} add up to ${sum}, more than its ${count.get(parent)}`);
    }
  }
  return problems;
}

test("splits: shared total, top level adds up, children within their parent", () => {
  const problems = entries("factors").flatMap(([id, list]) => splitProblems(list).map((p) => `factors/${id}: ${p}`));
  assert.deepEqual(problems, []);
});

test("split checks catch broken splits", () => {
  const e = (group: string, count: number, extra: Partial<SplitEntry> = {}): SplitEntry => ({
    stage: "arrests",
    year: 2025,
    basis: "nationality",
    group,
    numerator: { count, total: 1000, unit: "events", unknownShare: 0.1 },
    denominators: [{}],
    ...extra,
  });
  const good = [e("nationals", 500), e("foreign", 400), e("africa", 250, { parent: "foreign" }), e("ma", 200, { parent: "africa" })];
  assert.deepEqual(splitProblems(good), []);
  // A two-way split per offence is a separate split and does not disturb the all-offences one.
  const rob = (group: string, count: number) =>
    e(group, count, { measure: "rob", numerator: { count, total: 100, unit: "events", unknownShare: 0 } });
  const byOffence = [rob("nationals", 60), rob("foreign", 40)];
  assert.deepEqual(splitProblems([...good, ...byOffence]), []);
  assert.match(splitProblems([e("nationals", 500), e("foreign", 300)]).join(), /add up to 800, expected 900/);
  assert.match(splitProblems([...good, e("asia", 200, { parent: "foreign" })]).join(), /children of foreign add up to 450/);
  assert.match(splitProblems([e("nationals", 500), e("foreign", 400), e("ma", 5, { parent: "africa" })]).join(), /parent africa is not in the split/);
  const otherTotal = { count: 400, total: 999, unit: "events", unknownShare: 0.1 };
  assert.match(splitProblems([e("nationals", 500), e("foreign", 400, { numerator: otherTotal })]).join(), /share one numerator.total/);
  assert.match(splitProblems([e("nationals", 500), e("foreign", 400), e("non-citizen", 5, { parent: "foreign" })]).join(), /legacy groups/);
  assert.match(splitProblems([e("non-residents", 5)]).join(), /no denominators/);
});
