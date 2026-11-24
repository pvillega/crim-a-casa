// Redraws the static SVG in the browser (rotation, selection, new data) when the live scene is not running:
// no WebGL, data saving or reduced motion. A small chunk without three.js.
import type { Topology } from "topojson-specification";
import { applyLabels, type Payload } from "./dom.ts";
import { buildScene, fitView, FRAME, planarize, type PlanarMap } from "./project.ts";
import { renderSvg } from "./svg.ts";

const maps = new Map<string, Promise<PlanarMap>>();

export function geometry(p: Payload): Promise<PlanarMap> {
  let m = maps.get(p.url);
  if (!m) {
    m = fetch(p.url).then(async (r) => planarize((await r.json()) as Topology, p.map));
    maps.set(p.url, m);
  }
  return m;
}

export async function redraw(host: HTMLElement, p: Payload, uid: string): Promise<void> {
  const map = await geometry(p);
  const scene = buildScene(map, { ...p.input, selected: p.selected });
  const view = fitView(map, FRAME, p.yaw);
  host.querySelector(".cc-stage svg")!.outerHTML = renderSvg(map, scene, view, uid);
  applyLabels(host, map, scene, view, p);
}
