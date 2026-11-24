// <cc-map3d>: keeps the build-time SVG, makes it rotatable and tappable, and swaps in the three.js scene
// when the map nears the viewport, WebGL works, data saving is off and motion is allowed.
//
// Events (bubbling): "cc-select" with detail { id }. Method: update({ input, texts }) for a new measure;
// heights glide for 260 ms. Maps with the same data-sync value rotate together (the two maps of a duel).
import { areaOrder, type Payload } from "../../lib/map3d/payload.ts";
import type { LiveMap } from "../../lib/map3d/live.ts";
import { strings } from "./strings.ts";

const STEP = Math.PI / 12;
let uids = 0;

function canLive(): boolean {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

class CcMap3d extends HTMLElement {
  payload!: Payload;
  private live: LiveMap | null = null;
  private uid = `l${uids++}`;
  private frame = 0;
  private io?: IntersectionObserver;
  private onSync = (e: Event) => {
    const d = (e as CustomEvent<{ group: string; yaw: number; from: Element }>).detail;
    if (d.from !== this && d.group === this.dataset.sync) this.setYaw(d.yaw, false);
  };

  connectedCallback() {
    if (this.payload) return;
    this.payload = JSON.parse(this.querySelector("script[type='application/json']")!.textContent!);
    const stage = this.querySelector<HTMLElement>(".cc-stage")!;

    // Horizontal drag rotates; vertical drag scrolls the page (touch-action: pan-y in CSS). A tap selects.
    let down: { x: number; yaw: number; moved: boolean } | null = null;
    stage.addEventListener("pointerdown", (e) => {
      down = { x: e.clientX, yaw: this.payload.yaw, moved: false };
    });
    stage.addEventListener("pointermove", (e) => {
      if (!down || !(e.buttons & 1)) return;
      const dx = e.clientX - down.x;
      if (!down.moved && Math.abs(dx) > 4) {
        down.moved = true;
        stage.setPointerCapture(e.pointerId);
      }
      if (down.moved) this.setYaw(down.yaw + dx * 0.01);
    });
    stage.addEventListener("pointerup", (e) => {
      if (down && !down.moved) {
        const id = this.live
          ? this.live.pick(e.clientX, e.clientY)
          : ((e.target as Element).closest("[data-id]")?.getAttribute("data-id") ?? null);
        if (id) this.select(id);
      }
      down = null;
    });
    stage.addEventListener("pointercancel", () => (down = null));
    // A list box of the areas: Up and Down move the selection (highest first), Home and End jump to the ends,
    // Escape clears it; Left and Right keep rotating. Focus stays on the stage (aria-activedescendant).
    stage.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        this.setYaw(this.payload.yaw + (e.key === "ArrowLeft" ? -STEP : STEP));
        return;
      }
      const order = this.order();
      if (!order.length) return;
      const at = order.findIndex((a) => a.id === this.payload.selected);
      const n = order.length - 1;
      const next = ({ ArrowDown: Math.min(n, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: n, Escape: -1 } as Record<string, number>)[e.key];
      if (next === undefined || (next < 0 && at < 0)) return;
      e.preventDefault();
      this.select(order[next]?.id ?? null);
    });
    // Each option also selects on click, so touch screen readers can reach it.
    stage.addEventListener("click", (e) => {
      const id = (e.target as HTMLElement).dataset.opt;
      if (id) this.select(id);
    });
    document.addEventListener("cc-map3d-yaw", this.onSync);

    if (!canLive()) {
      // The build lays labels out for a full-size frame; a narrow stage (phones) redoes it so they do not overlap.
      if (stage.clientWidth < 600) this.redrawStatic();
      return;
    }
    this.io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((x) => x.isIntersecting)) return;
        this.io?.disconnect();
        void this.goLive();
      },
      { rootMargin: "300px 0px" },
    );
    this.io.observe(this);
  }

  disconnectedCallback() {
    document.removeEventListener("cc-map3d-yaw", this.onSync);
    this.io?.disconnect();
  }

  private async goLive() {
    try {
      const [{ mount }, { geometry }] = await Promise.all([import("../../lib/map3d/live.ts"), import("../../lib/map3d/static.ts")]);
      this.live = mount(this, await geometry(this.payload), this.payload);
      this.classList.add("is-live");
    } catch (err) {
      // The static map stays; it already shows everything.
      console.warn("cc-map3d: live renderer unavailable", err);
    }
  }

  /** Static mode redraws the SVG once per frame at most. */
  private redrawStatic() {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(async () => {
      const { redraw } = await import("../../lib/map3d/static.ts");
      await redraw(this, this.payload, this.uid);
    });
  }

  setYaw(yaw: number, broadcast = true) {
    this.payload = { ...this.payload, yaw };
    if (this.live) this.live.setYaw(yaw);
    else this.redrawStatic();
    if (broadcast && this.dataset.sync)
      document.dispatchEvent(new CustomEvent("cc-map3d-yaw", { detail: { group: this.dataset.sync, yaw, from: this } }));
  }

  private order() {
    return areaOrder(this.payload, strings[this.payload.lang as keyof typeof strings].few);
  }

  /** Marks the selected option (rewriting the options first when the areas or their texts changed). */
  private syncOptions(rebuild = false) {
    const stage = this.querySelector<HTMLElement>(".cc-stage")!;
    if (rebuild) {
      for (const o of stage.querySelectorAll("[data-opt]")) o.remove();
      for (const o of this.order()) {
        const el = document.createElement("div");
        el.setAttribute("role", "option");
        el.className = "visually-hidden";
        el.id = `${this.uid}-${o.id}`;
        el.dataset.opt = o.id;
        el.textContent = o.text;
        stage.append(el);
      }
    }
    stage.removeAttribute("aria-activedescendant");
    for (const o of stage.querySelectorAll<HTMLElement>("[data-opt]")) {
      const on = o.dataset.opt === this.payload.selected;
      o.setAttribute("aria-selected", "" + on);
      if (on) stage.setAttribute("aria-activedescendant", o.id);
    }
  }

  select(id: string | null) {
    this.payload = { ...this.payload, selected: id };
    this.syncOptions();
    if (this.live) this.live.select(id);
    else this.redrawStatic();
    this.dispatchEvent(new CustomEvent("cc-select", { bubbles: true, detail: { id } }));
  }

  /** New data for the same map, such as another measure: heights, labels and the area list follow it. */
  update(next: Pick<Payload, "input" | "texts">) {
    this.payload = { ...this.payload, ...next };
    this.syncOptions(true);
    if (this.live) this.live.update(this.payload);
    else this.redrawStatic();
  }
}

if (!customElements.get("cc-map3d")) customElements.define("cc-map3d", CcMap3d);
