// <cc-compare>: turns the comparison stage. Dragging sideways or Left and Right on the focused stage re-projects
// the build-time drawing with the same stageSvg the build and the share card use; labels open away from each other
// at every angle and the scale bars do not move (the view's scale is the same at every rotation). Under reduced
// motion the build-time drawing stays as it is.
import type { Ring } from "../../lib/map3d/project.ts";
import { labelCss, stageSvg, YAW, type StageInput } from "./compareLayout.ts";

const STEP = Math.PI / 12;

class CcCompare extends HTMLElement {
  connectedCallback() {
    const json = this.querySelector("script[type='application/json']");
    if (!json || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const p = JSON.parse(json.textContent!);
    // Rings come as a first point and then steps (see CompareMap.astro).
    const un = (rs: Ring[]) =>
      rs.map((r) => {
        const out = r.slice();
        for (let i = 2; i < out.length; i++) out[i] += out[i - 2];
        return out.map((v) => v * p.k);
      });
    const input: StageInput = {
      ...p.s,
      layout: {
        home: un(p.h),
        twin: un(p.t),
        homeBorders: un(p.hb),
        twinBorders: un(p.tb),
        anchor: p.a,
        shared: 0,
        smaller: p.sm,
        enlarged: p.e,
        map: { id: "compare", unitKm: 1, parts: [], points: [], bbox: p.bb, center: p.c, radius: p.r },
      },
    };
    let yaw = YAW;
    let frame = 0;
    const stages = [...this.querySelectorAll<HTMLElement>(".cm-stage")];
    const draw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        for (const st of stages) {
          const f = { width: +st.dataset.w!, height: +st.dataset.h! };
          if (!st.clientWidth) continue;
          // Labels are laid out for the stage's real width here (the build assumes the narrowest).
          const out = stageSvg(input, f, st.dataset.uid!, yaw, st.clientWidth);
          st.querySelector("svg")!.outerHTML = out.svg;
          for (const l of out.labels) {
            const el = st.querySelector<HTMLElement>(`.cm-label.${l.tone}`)!;
            el.classList.toggle("l", l.side === "l");
            el.classList.toggle("r", l.side === "r");
            el.style.cssText = labelCss(l, f);
          }
        }
      });
    };
    for (const st of stages) {
      st.tabIndex = 0;
      st.setAttribute("aria-label", `${st.getAttribute("aria-label")} ${st.dataset.hint}`);
      // Horizontal drag rotates; vertical drag scrolls the page (touch-action: pan-y).
      let down: { x: number; yaw: number; moved: boolean } | null = null;
      st.addEventListener("pointerdown", (e) => (down = { x: e.clientX, yaw, moved: false }));
      st.addEventListener("pointermove", (e) => {
        if (!down || !(e.buttons & 1)) return;
        const dx = e.clientX - down.x;
        if (!down.moved && Math.abs(dx) > 4) {
          down.moved = true;
          st.setPointerCapture(e.pointerId);
        }
        if (down.moved) {
          yaw = down.yaw + dx * 0.01;
          draw();
        }
      });
      st.addEventListener("pointerup", () => (down = null));
      st.addEventListener("pointercancel", () => (down = null));
      st.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        yaw += e.key === "ArrowLeft" ? -STEP : STEP;
        draw();
      });
    }
    new ResizeObserver(draw).observe(this);
    this.classList.add("is-live");
  }
}

if (!customElements.get("cc-compare")) customElements.define("cc-compare", CcCompare);
