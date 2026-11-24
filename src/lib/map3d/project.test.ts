import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Topology } from "topojson-specification";
import { buildScene, chooseLabels, fitView, heightOf, planarize, project, scaleBar, topHeight, FRAME, type PlanarMap } from "./project.ts";
import { liveProject } from "./live.ts";
import { renderSvg } from "./svg.ts";

const fixture = (id: string): PlanarMap =>
  planarize(JSON.parse(readFileSync(new URL(`./fixtures/${id}.topo.json`, import.meta.url), "utf8")) as Topology, id);
const maps = ["es-catalonia", "es-barcelona", "us-new-york-city"].map(fixture);
const [cat, bcn, nyc] = maps;

// A 10 km × 5 km rectangle at the equator, wound clockwise (the wrong way for an outer ring), with a point.
const square: Topology = {
  type: "Topology",
  objects: {
    parts: { type: "GeometryCollection", geometries: [{ type: "Polygon", id: "x-a", arcs: [[0]] }] },
    towns: { type: "GeometryCollection", geometries: [{ type: "Point", id: "x-t", coordinates: [0, 0.0225] }] },
  },
  arcs: [[[0, 0], [0, 0.045], [0.0898, 0.045], [0.0898, 0], [0, 0]]],
};

test("planarize: km scale, counter-clockwise outer rings, points kept", () => {
  const m = planarize(square, "x");
  const r = m.parts[0].polygons[0][0];
  const xs = r.filter((_, i) => i % 2 === 0), ys = r.filter((_, i) => i % 2 === 1);
  const wKm = (Math.max(...xs) - Math.min(...xs)) * m.unitKm, hKm = (Math.max(...ys) - Math.min(...ys)) * m.unitKm;
  assert.ok(Math.abs(wKm - 10) < 0.1, `width ${wKm}`);
  assert.ok(Math.abs(hKm - 5) < 0.1, `height ${hKm}`);
  let a = 0;
  for (let i = 0, n = r.length / 2; i < n; i++) a += r[2 * i] * r[(2 * i + 3) % r.length] - r[(2 * i + 2) % r.length] * r[2 * i + 1];
  assert.ok(a > 0, "outer ring must be counter-clockwise");
  assert.equal(m.points[0].id, "x-t");
  assert.ok(Number.isInteger(r[0]) && Number.isInteger(m.points[0].x));
});

test("fixtures: ids match the region-id convention and maps are quantised", () => {
  assert.deepEqual(cat.parts.map((p) => p.id).sort(), ["es-barcelona-province", "es-girona-province", "es-lleida-province", "es-tarragona-province"]);
  assert.equal(cat.points.length, 70);
  assert.equal(bcn.parts.length, 10);
  assert.equal(nyc.parts.length, 5);
  for (const m of maps) assert.ok(m.radius > 1000 && m.radius < 5000, `${m.id} radius ${m.radius}`);
});

test("height is linear from zero and never truncated", () => {
  assert.equal(heightOf(bcn, 0, 10), 0);
  assert.equal(heightOf(bcn, 10, 10), topHeight(bcn));
  assert.equal(heightOf(bcn, 2.5, 10) * 4, heightOf(bcn, 10, 10));
  // Shared max: a duel passes the same max to both maps, so equal values reach equal screen heights.
  const vb = fitView(bcn, FRAME, 0), vn = fitView(nyc, FRAME, 0);
  const px = (m: PlanarMap, v: ReturnType<typeof fitView>) => project(v, m.center[0], m.center[1], 0)[1] - project(v, m.center[0], m.center[1], heightOf(m, 3, 5))[1];
  assert.ok(Math.abs(px(bcn, vb) - px(nyc, vn)) < 0.5, `${px(bcn, vb)} vs ${px(nyc, vn)}`);
});

test("scene: small areas hatch and are never 'highest'; grade C draws outlines, no plane, no ranking", () => {
  const items = [
    { featureId: "us-manhattan", value: 9, small: true },
    { featureId: "us-bronx", value: 7 },
    { featureId: "us-brooklyn", value: 3 },
  ];
  const s = buildScene(nyc, { items, plane: { value: 5, label: "x", tone: "home" } });
  assert.equal(s.max, 9);
  assert.equal(s.prisms.find((p) => p.id === "us-staten-island")!.kind, "empty");
  assert.ok(s.prisms.find((p) => p.id === "us-manhattan")!.small);
  assert.equal(s.plane!.z, heightOf(nyc, 5, 9));
  assert.deepEqual(chooseLabels(s, 1, null), ["us-bronx"]);
  assert.deepEqual(chooseLabels(s, 1, "us-manhattan"), ["us-manhattan", "us-bronx"]);
  const c = buildScene(nyc, { items, mode: "outline", plane: { value: 5, label: "x", tone: "home" } });
  assert.equal(c.plane, null);
  assert.ok(c.prisms.every((p) => p.color === null));
  assert.deepEqual(chooseLabels(c, 3, null), []);
  const svg = renderSvg(nyc, c, fitView(nyc, FRAME, 0), "t");
  assert.match(svg, /stroke-dasharray="3 3"/);
});

test("towers: column height is the rate, footprint grows with residents, regions become flat bases", () => {
  const s = buildScene(cat, {
    items: [{ featureId: "es-barcelona-province", value: 50 }],
    towers: [
      { featureId: "es-barcelona", value: 98, population: 1_732_000 },
      { featureId: "es-sitges", value: 49, population: 33_000 },
    ],
  });
  const big = s.prisms.find((p) => p.id === "es-barcelona")!, small = s.prisms.find((p) => p.id === "es-sitges")!;
  assert.equal(s.prisms.find((p) => p.id === "es-barcelona-province")!.kind, "base");
  assert.ok(Math.abs(big.h - 2 * small.h) < 1e-9);
  assert.ok(big.polygons[0][0][0] - big.anchor[0] > 2 * (small.polygons[0][0][0] - small.anchor[0]));
});

test("static and live renders match: the three.js camera lands every vertex where the SVG draws it", () => {
  for (const m of maps) {
    for (const yaw of [-0.3, 0.9, 2.5]) {
      const v = fitView(m, FRAME, yaw);
      let worst = 0;
      for (const part of m.parts) {
        const r = part.polygons[0][0];
        for (let i = 0; i < r.length; i += 14) {
          for (const z of [0, topHeight(m)]) {
            const a = project(v, r[i], r[i + 1], z), b = liveProject(v, m, r[i], r[i + 1], z);
            worst = Math.max(worst, Math.hypot(a[0] - b[0], a[1] - b[1]));
          }
        }
      }
      assert.ok(worst < 0.01, `${m.id} yaw ${yaw}: ${worst}px apart`);
    }
  }
});

test("fit: map stays inside the frame at every rotation; scale bar is a round length", () => {
  for (const m of maps) {
    for (let yaw = 0; yaw < 2 * Math.PI; yaw += 0.4) {
      const v = fitView(m, FRAME, yaw);
      for (const part of m.parts) {
        const r = part.polygons[0][0];
        for (let i = 0; i < r.length; i += 2) {
          const [x, y] = project(v, r[i], r[i + 1], topHeight(m));
          assert.ok(x >= 0 && x <= FRAME.width && y >= 0 && y <= FRAME.height, `${m.id} at yaw ${yaw}`);
        }
      }
      const s = scaleBar(v, m);
      assert.match(String(s.km), /^(1|2|5)(0*|\.0*[1-9]?)$|^0\.0*(1|2|5)$/);
    }
  }
});
