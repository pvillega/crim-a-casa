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
 * The keyboard list of areas, highest first, written from the payload: it only works with JavaScript, so
 * the page does not ship it. `few` is the hidden note for areas with fewer than 20 events.
 */
export function renderAreaList(host: HTMLElement, p: Payload, few: string): void {
  const list = host.querySelector<HTMLElement>(".cc-areas");
  if (!list) return;
  const { items, towers = [], columns } = p.input;
  const valued = [...items, ...(columns === "centres" ? [] : towers)].filter((i) => p.texts[i.featureId]).sort((a, b) => b.value - a.value);
  list.replaceChildren(
    ...valued.map((i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.id = i.featureId;
      b.setAttribute("aria-pressed", String(i.featureId === p.selected));
      b.textContent = p.texts[i.featureId];
      if (i.small) {
        const s = document.createElement("span");
        s.className = "visually-hidden";
        s.textContent = ` (${few})`;
        b.append(s);
      }
      li.append(b);
      return li;
    }),
  );
  list.closest<HTMLElement>(".cc-areas-wrap")!.hidden = valued.length === 0;
}
