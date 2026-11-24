// What Map3D.astro inlines for <cc-map3d>, and the list of its areas. Kept apart from dom.ts so the element's
// first load does not pull in the projection code, which only the lazy renderers need.
import type { SceneInput } from "./project.ts";

export interface Payload {
  map: string;
  /** The map's TopoJSON as a static asset. */
  url: string;
  input: SceneInput;
  /** Label text per area, such as "Ciutat Vella 2,4". */
  texts: Record<string, string>;
  labelCount: number;
  yaw: number;
  selected: string | null;
  /** Used for the scale bar text. */
  lang: string;
}

/**
 * The areas a keyboard steps through on the focused map, highest first: the same ones that carry a label, with
 * "fewer than 20 cases" spelled out for screen readers. They are the options of the map's list box.
 */
export function areaOrder(p: Payload, few: string): { id: string; text: string }[] {
  const { items, towers = [], columns } = p.input;
  return [...items, ...(columns === "centres" ? [] : towers)]
    .filter((i) => p.texts[i.featureId])
    .sort((a, b) => b.value - a.value)
    .map((i) => ({ id: i.featureId, text: p.texts[i.featureId] + (i.small ? ` (${few})` : "") }));
}
