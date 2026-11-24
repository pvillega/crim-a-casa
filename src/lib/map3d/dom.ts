// Browser side shared by both renderers: the payload Map3D.astro inlines, and the code that moves the
// HTML labels and scale bar for a view. live.ts calls it on every frame; static.ts after a redraw.
import { layoutLabels, scaleBar, type PlanarMap, type Scene, type View } from "./project.ts";
import { labelStyle } from "./svg.ts";
import type { Payload } from "./payload.ts";

export type { Payload };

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
      // The list box's options carry the text for assistive technology; labels are visual only.
      el.setAttribute("aria-hidden", "true");
      stage.append(el);
    }
    if (el.textContent !== p.texts[l.id]) el.textContent = p.texts[l.id];
    el.style.cssText = labelStyle(l.x, l.y, l.stem, view);
    el.hidden = !l.shown;
    el.classList.toggle("sel", l.id === p.selected);
  }
  // Areas without a text in this view (town labels while the split is on).
  for (const el of spans.values()) el.hidden = true;
  const bar = host.querySelector<HTMLElement>(".cc-scale");
  if (bar) {
    const s = scaleBar(view, map);
    bar.style.setProperty("--bar", `${(s.px / view.frame.width) * 100}cqw`);
    bar.querySelector("span")!.textContent = `${new Intl.NumberFormat(p.lang).format(s.km)} km`;
  }
}
