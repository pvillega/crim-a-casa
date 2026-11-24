// Checks the maps in src/data/geo against the region files: every map a region names exists, every feature is a
// region, every part is drawn somewhere, every map fits the 30 KB gzip budget and has its attribution.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const dir = new URL("../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, dir), "utf8"));

type Geometry = { id: string; type: string | null };
type Topology = { objects: Record<string, { geometries: Geometry[] }> };
const maps = new Map<string, Topology>(
  readdirSync(new URL("geo/", dir))
    .filter((f) => f.endsWith(".topo.json"))
    .map((f) => [f.replace(/\.topo\.json$/, ""), read(`geo/${f}`)]),
);
const regions = new Map<string, { role: string; map: string | null; featureId: string | null }>(
  readdirSync(new URL("regions/", dir)).map((f) => [f.replace(/\.json$/, ""), read(`regions/${f}`)]),
);
const featureIds = (t: Topology) => Object.values(t.objects).flatMap((o) => o.geometries.map((g) => g.id));

test("every home region and twin has its own map, and every map a region names exists", () => {
  const pairs: { home: string; twin: string }[] = read("pairs.json");
  for (const id of new Set(pairs.flatMap((p) => [p.home, p.twin]))) assert.ok(maps.has(id), `geo/${id}.topo.json`);
  for (const [id, r] of regions) if (r.map) assert.ok(existsSync(new URL(`geo/${r.map}.topo.json`, dir)), `regions/${id}: map ${r.map}`);
});

test("every feature is a region with that featureId, and a one-area map draws its own region", () => {
  for (const [mapId, t] of maps) {
    const ids = featureIds(t);
    assert.equal(new Set(ids).size, ids.length, `${mapId}: duplicate feature ids`);
    assert.ok(t.objects.areas.geometries.every((g) => g.type), `${mapId}: an area lost its geometry`);
    for (const id of ids) assert.equal(regions.get(id)?.featureId, id, `${mapId}: feature ${id} has no region with that featureId`);
    if (t.objects.areas.geometries.length === 1) assert.equal(t.objects.areas.geometries[0].id, mapId);
  }
});

test("every part region is drawn in at least one map", () => {
  const drawn = new Set([...maps.values()].flatMap(featureIds));
  for (const [id, r] of regions) if (r.role === "part") assert.ok(drawn.has(r.featureId ?? id), `${id} is in no map`);
});

test("each map is under 30 KB gzip and credits its sources", () => {
  const attribution = read("geo/attribution.json");
  for (const mapId of maps.keys()) {
    const bytes = gzipSync(readFileSync(new URL(`geo/${mapId}.topo.json`, dir))).length;
    assert.ok(bytes < 30 * 1024, `${mapId}: ${bytes} bytes gzip`);
    const sources: string[] = attribution.maps[mapId] ?? [];
    assert.ok(sources.length > 0, `${mapId}: no attribution`);
    for (const s of sources) assert.ok(attribution.sources[s]?.licence, `${mapId}: source ${s} has no licence`);
  }
});
