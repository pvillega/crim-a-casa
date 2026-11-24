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

export function applyLabels(host: HTMLElement, map: PlanarMap, scene: Scene, view: View, p: Payload): void {
  const placed = layoutLabels(scene, view, p.texts, p.labelCount, p.selected);
  for (const l of placed) {
    const el = host.querySelector<HTMLElement>(`.cc-label[data-id="${CSS.escape(l.id)}"]`);
    if (!el) continue;
    el.style.cssText = labelStyle(l.x, l.y, l.stem, view);
    el.hidden = !l.shown;
    el.classList.toggle("sel", l.id === p.selected);
  }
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
