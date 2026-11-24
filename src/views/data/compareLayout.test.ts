import { test } from "node:test";
import assert from "node:assert/strict";
import { loadOutline } from "../../lib/og/maps.ts";
import { compareLayout, inside, NARROW, NARROWEST, OVERLAP, stageSvg, type LabelBox, type StageInput } from "./compareLayout.ts";

const width = (o: number[][]) => {
  const xs = o.flatMap((r) => r.filter((_, i) => i % 2 === 0));
  return Math.max(...xs) - Math.min(...xs);
};

test("the two outlines share the target area on one km scale, home left of twin, pillars inside both", () => {
  // Similar sizes, the 16.6× extreme, and two concave coastal shapes.
  for (const [a, b] of [
    ["es-catalonia", "us-new-york-city"],
    ["es-catalonia", "es-barcelona"],
    ["es-girona-province", "es-tarragona-province"],
  ]) {
    const A = loadOutline(a)!, B = loadOutline(b)!;
    const l = compareLayout(A, B);
    assert.ok(Math.abs(l.shared - OVERLAP) <= 0.02, `${a}/${b}: shared ${l.shared}`);
    // One km scale up to 3× apart; beyond, the smaller is enlarged to exactly a third of the larger.
    const ratio = width(l.home) / width(l.twin);
    if (l.enlarged) assert.ok(Math.abs(Math.max(ratio, 1 / ratio) - 3) < 0.4, `${a}/${b}: ${ratio}`);
    else assert.ok(Math.abs(width(l.home) - width(A)) < 1e-6 && Math.abs(width(l.twin) - width(B)) < 1e-6);
    const cx = (o: number[][]) => o[0].filter((_, i) => i % 2 === 0).reduce((s, v) => s + v, 0) / (o[0].length / 2);
    assert.ok(cx(l.home) < cx(l.twin), `${a}/${b}: home is left`);
    assert.ok(inside(l.home, ...l.anchor) && inside(l.twin, ...l.anchor), `${a}/${b}: anchor inside both`);
  }
});

test("a pair within 3× shares one scale; Catalonia against Barcelona city enlarges the city and gives it its own bar", () => {
  const near = compareLayout(loadOutline("es-girona-province")!, loadOutline("es-tarragona-province")!);
  assert.equal(near.enlarged, null);
  const far = compareLayout(loadOutline("es-catalonia")!, loadOutline("es-barcelona")!);
  assert.equal(far.enlarged?.side, "twin");
  assert.ok(far.enlarged!.factor > 4);
  const side = (name: string) => ({ name, figure: "1", value: 1, small: false });
  const s = stageSvg({ layout: far, home: side("a"), twin: side("b"), outline: false }, { width: 640, height: 400 }, "t");
  assert.deepEqual(s.scales.map((x) => x.tone), ["home", "twin"]);
  // The city's bar stands for fewer km per px, by the enlargement.
  assert.ok(s.scales[1].km / s.scales[1].px < s.scales[0].km / s.scales[0].px);
});

test("column heights compare the rates linearly from zero; grade C draws them dashed at the same heights", () => {
  const l = compareLayout(loadOutline("es-catalonia")!, loadOutline("us-new-york-city")!);
  const side = (name: string, value: number) => ({ name, figure: String(value), value, small: false });
  const at = (a: number, b: number, outline = false) => stageSvg({ layout: l, home: side("Catalonia", a), twin: side("New York City", b), outline }, { width: 640, height: 400 }, "t");
  const s = at(303, 176), ground = at(0, 0);
  const rise = (t: "home" | "twin") => ground.labels.find((x) => x.tone === t)!.y - s.labels.find((x) => x.tone === t)!.y;
  assert.ok(Math.abs(rise("home") / rise("twin") - 303 / 176) < 0.02);
  const c = at(303, 176, true);
  assert.deepEqual(c.labels.map((x) => x.y), s.labels.map((x) => x.y));
  assert.ok(c.svg.includes("stroke-dasharray") && !s.svg.includes("stroke-dasharray"));
});

test("at every angle the label of the column further left opens left and the other right", () => {
  const l = compareLayout(loadOutline("es-catalonia")!, loadOutline("es-barcelona-province")!);
  const side = (name: string, value: number) => ({ name, figure: String(value), value, small: false });
  for (let yaw = -Math.PI; yaw < Math.PI; yaw += Math.PI / 6) {
    const s = stageSvg({ layout: l, home: side("a", 3), twin: side("b", 2), outline: false }, { width: 640, height: 400 }, "t", yaw);
    const left = s.labels.find((x) => x.side === "l")!, right = s.labels.find((x) => x.side === "r")!;
    assert.ok(left.x <= right.x, `yaw ${yaw}`);
    assert.notEqual(left.tone, right.tone);
  }
});

test("for every pair, measure and language the two labels never meet and stay inside the stage", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const { pairMeasures } = await import("../../lib/og/cards.ts");
  const { pairLayout } = await import("../../lib/og/maps.ts");
  const { allPairs } = await import("../../lib/pairs.ts");
  const { formatRate } = await import("../../lib/format.ts");
  const { FRAME } = await import("../../lib/map3d/project.ts");
  const dir = new URL("../../data/", import.meta.url);
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, dir), "utf8"));
  const byFile = (sub: string) => new Map(readdirSync(new URL(`${sub}/`, dir)).map((f) => [f.replace(/\.json$/, ""), read(`${sub}/${f}`)]));
  const data = {
    regions: byFile("regions"),
    observations: byFile("observations"),
    factors: byFile("factors"),
    caveats: byFile("caveats"),
    sources: byFile("sources"),
    measures: read("measures.json").sort((a: { order: number }, b: { order: number }) => a.order - b.order),
    pairs: read("pairs.json"),
  };
  // The phone frame from a 320 px screen to its 480 px breakpoint, and the 16:10 frame at its narrowest and widest.
  const stages = [
    { frame: NARROW, px: [NARROWEST.narrow, 328, 358, 419, 448] },
    { frame: FRAME, px: [NARROWEST.wide, 563, 708, 856] },
  ];
  let checked = 0;
  for (const { home, twin } of allPairs(data.pairs)) {
    const A = data.regions.get(home), B = data.regions.get(twin);
    const layout = A?.map && B?.map ? pairLayout(A.map, B.map) : null;
    if (!layout) continue;
    for (const { d } of pairMeasures(data as never, home, twin))
      for (const lang of ["ca", "es", "en"] as const) {
        const side = (name: string, s: typeof d.a) => ({ name, figure: `${s.small ? "≈" : ""}${formatRate(lang, s.rate)}`, value: s.rate, small: s.small });
        const input: StageInput = { layout, home: side(A.name[lang], d.a), twin: side(B.name[lang], d.b), outline: d.grade === "C" };
        for (const { frame, px } of stages)
          for (const w of px) {
            const [a, b]: LabelBox[] = stageSvg(input, frame, "t", undefined, w).labels.map((l) => l.box);
            const where = `${home}/${twin} ${d.measure} ${lang} ${frame.width}@${w}px`;
            assert.ok(!(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1), `${where}: labels meet`);
            for (const x of [a, b]) assert.ok(x.x0 >= 0 && x.y0 >= 0 && x.x1 <= frame.width && x.y1 <= frame.height, `${where}: label leaves the stage`);
            checked++;
          }
      }
  }
  assert.ok(checked > 1000, `${checked} stages`);
});
