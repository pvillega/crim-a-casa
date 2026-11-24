// Browser side shared by both renderers: the payload Map3D.astro inlines, and the code that moves the
// HTML labels and scale bar for a view. live.ts calls it on every frame; static.ts after a redraw.
import { layoutLabels, planeLabelAt, scaleBar, type PlanarMap, type Scene, type SceneInput, type View } from "./project.ts";
import { labelStyle } from "./svg.ts";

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
 * Moves, writes and shows the labels for a view. The page ships only the labels shown at load; a label
 * another view needs (a new selection, another measure) is created here, and one it no longer shows is hidden.
 */
export function applyLabels(host: HTMLElement, map: PlanarMap, scene: Scene, view: View, p: Payload): void {
  const stage = host.querySelector<HTMLElement>(".cc-stage")!;
  // Labels keep their 12 px size, so on a stage narrower than the frame they need more room in frame units.
  const k = Math.max(1, view.frame.width / (stage.clientWidth || view.frame.width));
  const placed = layoutLabels(scene, view, p.texts, p.labelCount, p.selected, k);
  const spans = new Map([...stage.querySelectorAll<HTMLElement>(".cc-label")].map((el) => [el.dataset.id!, el]));
  for (const l of placed) {
    let el = spans.get(l.id);
    spans.delete(l.id);
    if (!el) {
      if (!l.shown) continue;
      el = document.createElement("span");
      el.className = "cc-label";
      el.dataset.id = l.id;
      stage.append(el);
    }
    if (el.textContent !== p.texts[l.id]) el.textContent = p.texts[l.id];
    el.style.cssText = labelStyle(l.x, l.y, l.stem, view);
    el.hidden = !l.shown;
    el.classList.toggle("sel", l.id === p.selected);
  }
  // Areas without a text in this view (town labels while the split is on).
  for (const el of spans.values()) el.hidden = true;
  const plane = host.querySelector<HTMLElement>(".cc-plane-label");
  const at = planeLabelAt(scene, view);
  if (plane && at) plane.style.cssText = labelStyle(at.x, at.y, 0, view);
  const bar = host.querySelector<HTMLElement>(".cc-scale");
  if (bar) {
    const s = scaleBar(view, map);
    bar.style.setProperty("--bar", `${(s.px / view.frame.width) * 100}cqw`);
    bar.querySelector("span")!.textContent = `${new Intl.NumberFormat(p.lang).format(s.km)} km`;
  }
}

/**
 * The areas a keyboard steps through on the focused map, highest first: the same ones that carry a label, with
 * "fewer than 20 cases" spelled out for screen readers. Up and Down select the next one; the map announces it.
 */
export function areaOrder(p: Payload, few: string): { id: string; text: string }[] {
  const { items, towers = [], columns } = p.input;
  return [...items, ...(columns === "centres" ? [] : towers)]
    .filter((i) => p.texts[i.featureId])
    .sort((a, b) => b.value - a.value)
    .map((i) => ({ id: i.featureId, text: p.texts[i.featureId] + (i.small ? ` (${few})` : "") }));
}
