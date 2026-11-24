// Live renderer: the same scene as svg.ts, drawn with three.js. Loaded lazily by <cc-map3d> when the map
// nears the viewport, WebGL works, data saving is off and motion is allowed. Imports named parts only, so
// the chunk stays small. The camera reproduces project.ts exactly (see project.test.ts).
import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineDashedMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Path,
  Raycaster,
  RepeatWrapping,
  Scene as ThreeScene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three";
import { applyLabels, type Payload } from "./dom.ts";
import {
  BASE_WALL,
  buildScene,
  cameraSetup,
  fitView,
  floor,
  FRAME,
  NO_DATA,
  OUTLINE,
  shade,
  TONE,
  type PlanarMap,
  type Polygon,
  type Prism,
  type RGB,
  type Scene,
  type View,
} from "./project.ts";
import { edgeColor, isOutlined } from "./svg.ts";

const GLIDE_MS = 260;

/** Camera and the two groups that place the map: `rot` turns by yaw about the vertical, `inner` moves the map centre to the origin. */
export function createRig(view: View, map: PlanarMap) {
  const s = cameraSetup(view, map);
  const camera = new OrthographicCamera(s.left, s.right, s.top, s.bottom, s.near, s.far);
  camera.up.set(...s.up);
  camera.position.set(...s.position);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const rot = new Group();
  rot.rotation.z = view.yaw;
  const inner = new Group();
  inner.position.set(-view.ox, -view.oy, 0);
  rot.add(inner);
  rot.updateMatrixWorld(true);
  return { camera, rot, inner };
}

const color = (c: RGB, m = 1) => new Color().setRGB((c[0] * m) / 255, (c[1] * m) / 255, (c[2] * m) / 255, SRGBColorSpace);
/** "#rrggbb" or "#rrggbbaa" from edgeColor → colour and opacity. */
function cssColor(s: string): [Color, number] {
  return [new Color(s.slice(0, 7)), s.length > 7 ? parseInt(s.slice(7), 16) / 255 : 1];
}

function shapes(polygons: Polygon[]): Shape[] {
  return polygons.map(([outer, ...holes]) => {
    const pts = (r: number[]) => Array.from({ length: r.length / 2 }, (_, i) => new Vector2(r[2 * i], r[2 * i + 1]));
    const s = new Shape(pts(outer));
    for (const h of holes) s.holes.push(new Path(pts(h)));
    return s;
  });
}

/** Per-vertex colours from the face normals, with the same shading as the SVG walls and tops. */
function paint(g: BufferGeometry, base: RGB, flatWalls: boolean): void {
  const n = g.getAttribute("normal"), out = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const nz = n.getZ(i);
    const c = color(base, flatWalls && Math.abs(nz) < 0.5 ? BASE_WALL : shade(n.getX(i), n.getY(i), nz));
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new Float32BufferAttribute(out, 3));
}

function ringLoop(r: number[], material: Material): LineLoop {
  const pos: number[] = [];
  for (let i = 0; i < r.length; i += 2) pos.push(r[i], r[i + 1], 0);
  const loop = new LineLoop(new BufferGeometry().setAttribute("position", new Float32BufferAttribute(pos, 3)), material);
  loop.computeLineDistances();
  return loop;
}

/**
 * Hatching as a texture. `walls`: opaque, vertical stripes that multiply the wall colour; wall UVs run along
 * the wall in u and up the (scaled) height in v, so stripes that vary only in u stay even as heights glide.
 */
function hatchTexture(walls = false): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const x = c.getContext("2d")!;
  if (walls) {
    x.fillStyle = "#fff";
    x.fillRect(0, 0, 16, 16);
    x.fillStyle = "rgb(70,70,80)";
    x.fillRect(0, 0, 5, 16);
  } else {
    x.strokeStyle = "rgba(7,11,20,.6)";
    x.lineWidth = 4;
    x.beginPath();
    for (let o = -16; o <= 32; o += 16) { x.moveTo(o, 0); x.lineTo(o + 16, 16); }
    x.stroke();
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

interface Built {
  prism: Prism;
  /** Scaled in z to the current height; one mesh per band, each spanning its fraction of the height. */
  body: Group;
  /** Top edge and hatching, moved to the current height. */
  top: Group;
}

export interface LiveMap {
  update(p: Payload): void;
  setYaw(yaw: number): void;
  select(id: string | null): void;
  /** The area under a viewport point, or null. */
  pick(clientX: number, clientY: number): string | null;
  destroy(): void;
}

export function mount(host: HTMLElement, map: PlanarMap, payload: Payload): LiveMap {
  let p = payload;
  const stage = host.querySelector<HTMLElement>(".cc-stage")!;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  stage.prepend(canvas);
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const three = new ThreeScene();
  let view = fitView(map, FRAME, p.yaw);
  let rig = createRig(view, map);
  three.add(rig.rot);
  const hatch = hatchTexture();
  hatch.repeat.set(view.k / 6, view.k / 6);
  const wallHatch = hatchTexture(true);
  wallHatch.repeat.set(view.k / 6, 1);

  // Floor: disc, rim and grid, as in the SVG.
  const fl = floor(map);
  const ground = new Group();
  const disc = new Mesh(new CircleGeometry(fl.radius, 96), new MeshBasicMaterial({ color: color([17, 28, 54]), transparent: true, opacity: 0.55, depthWrite: false }));
  disc.position.set(map.center[0], map.center[1], -0.5);
  const rim: number[] = [];
  for (let i = 0; i < 96; i++) rim.push(map.center[0] + fl.radius * Math.cos((i / 48) * Math.PI), map.center[1] + fl.radius * Math.sin((i / 48) * Math.PI));
  const grid = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(fl.grid.flatMap((s) => [s[0], s[1], 0, s[2], s[3], 0]), 3));
  ground.add(disc, ringLoop(rim, new LineBasicMaterial({ color: color([120, 150, 230]), transparent: true, opacity: 0.35 })),
    new LineSegments(grid, new LineBasicMaterial({ color: color([120, 150, 230]), transparent: true, opacity: 0.13, depthWrite: false })));
  rig.inner.add(ground);

  let scene = buildScene(map, { ...p.input, selected: p.selected });
  let built: Built[] = [];
  let planeObj: Group | null = null;
  const heights = new Map<string, number>();
  let planeZ = 0;
  let tween = 0;

  function dispose(o: Object3D) {
    o.traverse((c) => {
      const m = c as Mesh;
      m.geometry?.dispose();
      for (const mat of ([] as Material[]).concat(m.material ?? [])) mat.dispose();
    });
  }

  function build() {
    for (const b of built) { rig.inner.remove(b.body, b.top); dispose(b.body); dispose(b.top); }
    if (planeObj) { rig.inner.remove(planeObj); dispose(planeObj); planeObj = null; }
    scene = buildScene(map, { ...p.input, selected: p.selected });
    built = scene.prisms.map((prism) => {
      const outlined = isOutlined(scene, prism);
      const body = new Group();
      const segments = prism.bands ?? [{ from: 0, to: 1, color: prism.color ?? NO_DATA, hatched: false }];
      for (const seg of segments) {
        const geo = new ExtrudeGeometry(shapes(prism.polygons), { depth: 1, bevelEnabled: false });
        const mat = outlined
          ? new MeshBasicMaterial({ color: color(OUTLINE), transparent: true, opacity: 0.06, depthWrite: false })
          : new MeshBasicMaterial({ vertexColors: true, map: seg.hatched ? wallHatch : null });
        if (!outlined) paint(geo, seg.color, prism.kind === "base");
        const mesh = new Mesh(geo, mat);
        mesh.position.z = seg.from;
        mesh.scale.z = Math.max(seg.to - seg.from, 1e-4);
        mesh.userData.id = prism.kind === "part" || prism.kind === "tower" ? prism.id : null;
        mesh.renderOrder = prism.layer;
        body.add(mesh);
      }
      const top = new Group();
      const [edge, opacity] = cssColor(edgeColor(scene, prism));
      const line = outlined
        ? new LineDashedMaterial({ color: edge, transparent: true, opacity, dashSize: 3 / view.k, gapSize: 3 / view.k })
        : new LineBasicMaterial({ color: edge, transparent: true, opacity });
      for (const poly of prism.polygons) for (const r of poly) top.add(ringLoop(r, line));
      const hatchTop = prism.bands ? prism.bands[prism.bands.length - 1].hatched : prism.small;
      if (hatchTop && !outlined) {
        const h = new Mesh(new ShapeGeometry(shapes(prism.polygons)), new MeshBasicMaterial({ map: hatch, transparent: true, depthWrite: false }));
        h.position.z = 0.002 * map.radius;
        top.add(h);
      }
      rig.inner.add(body, top);
      return { prism, body, top };
    });
    if (scene.plane) {
      const { ring, tone } = scene.plane;
      planeObj = new Group();
      const fill = new Mesh(
        new ShapeGeometry(shapes([[ring]])),
        new MeshBasicMaterial({ color: color(TONE[tone]), transparent: true, opacity: 0.1, depthWrite: false }),
      );
      fill.renderOrder = 5;
      planeObj.add(fill, ringLoop(ring, new LineDashedMaterial({ color: color(TONE[tone]), dashSize: 5 / view.k, gapSize: 4 / view.k })));
      rig.inner.add(planeObj);
    }
  }

  /** Puts every prism at `t` (0 to 1) of the way from its previous height to its target, then draws. */
  function place(from: Map<string, number>, fromPlane: number, t: number) {
    const e = 1 - (1 - t) ** 3;
    for (const b of built) {
      const h0 = from.get(b.prism.id) ?? 0;
      const h = h0 + (b.prism.h - h0) * e;
      heights.set(b.prism.id, h);
      b.body.scale.z = Math.max(h, 1e-3);
      b.body.visible = h > 1e-3 || b.prism.kind === "empty";
      b.top.position.z = h + 0.001 * map.radius;
    }
    if (scene.plane && planeObj) {
      planeZ = fromPlane + (scene.plane.z - fromPlane) * e;
      planeObj.position.z = planeZ;
    }
    draw();
  }

  function draw() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio())) renderer.setSize(w, h, false);
    renderer.render(three, rig.camera);
    // Labels follow the heights on screen right now.
    const now: Scene = { ...scene, prisms: scene.prisms.map((x) => ({ ...x, h: heights.get(x.id) ?? x.h })), plane: scene.plane && { ...scene.plane, z: planeZ } };
    applyLabels(host, map, now, view, p);
  }

  function glide() {
    const from = new Map(heights), fromPlane = planeZ;
    cancelAnimationFrame(tween);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / GLIDE_MS);
      place(from, fromPlane, t);
      if (t < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  }

  build();
  // Opens at the static map's heights, so the swap from SVG is invisible.
  place(new Map(scene.prisms.map((x) => [x.id, x.h])), scene.plane?.z ?? 0, 1);
  const resize = new ResizeObserver(() => draw());
  resize.observe(stage);
  const raycaster = new Raycaster();

  return {
    update(next) {
      p = next;
      build();
      glide();
    },
    setYaw(yaw) {
      p = { ...p, yaw };
      view = fitView(map, FRAME, yaw);
      rig.rot.rotation.z = yaw;
      rig.rot.updateMatrixWorld(true);
      draw();
    },
    select(id) {
      p = { ...p, selected: id };
      const from = new Map(heights), fromPlane = planeZ;
      build();
      place(from, fromPlane, 1);
    },
    pick(x, y) {
      const b = canvas.getBoundingClientRect();
      raycaster.setFromCamera(new Vector2(((x - b.left) / b.width) * 2 - 1, -((y - b.top) / b.height) * 2 + 1), rig.camera);
      const hit = raycaster.intersectObjects(built.map((b) => b.body), true).find((h) => h.object.userData.id);
      return hit ? (hit.object.userData.id as string) : null;
    },
    destroy() {
      cancelAnimationFrame(tween);
      resize.disconnect();
      dispose(three);
      hatch.dispose();
      wallHatch.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

/** Screen position of a world point through the live camera, for tests. */
export function liveProject(view: View, map: PlanarMap, x: number, y: number, z: number): [number, number] {
  const { camera, inner } = createRig(view, map);
  const v = new Vector3(x, y, z).applyMatrix4(inner.matrixWorld).project(camera);
  return [((v.x + 1) / 2) * view.frame.width, ((1 - v.y) / 2) * view.frame.height];
}
