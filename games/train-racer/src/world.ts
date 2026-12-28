import { peckham, adventure, altitude, slope, gap, tunnel } from "./course";
import * as T from "three";
import { config, expressPose, samples, gates, rail, type Pose } from "./race";
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.1, 1100),
  renderer = new T.WebGLRenderer({ antialias: true });
// Tunnel filters create a stacking context. Keep the scene below every overlay.
document.body.prepend(renderer.domElement);
renderer.domElement.style.pointerEvents = "none";
onresize = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
window.dispatchEvent(new Event("resize"));
scene.background = new T.Color(0x91daff);
scene.fog = new T.FogExp2(0xbfe7ff, 0.0029);
const sun = new T.DirectionalLight(0xffefcd, 2.1);
sun.position.set(55, 85, -35);
scene.add(new T.HemisphereLight(0xfffaff, 0x909aba, 1.76), sun);
const box = new T.BoxGeometry(),
  cone = new T.ConeGeometry(0.5, 1, 7),
  round = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  ball = new T.IcosahedronGeometry(0.5, 1);
const ink = 0x192d42,
  red = config.paint,
  gold = 0xffbe25,
  white = 0xfff5cd;
import { Obstacles, treeRebound } from "./obstacles";
export const obstacles = new Obstacles();
const falling: { age: number; apply: (t: number) => void }[] = [];
export function resetScenery() {
  obstacles.reset();
  for (const f of falling) f.apply(0);
  falling.length = 0;
}
export function stepScenery() {
  for (const f of falling) if (f.age < 34) f.apply(++f.age / 34);
}
// All breakable parts use the box batch. Keep their original matrices for retries.
let boxes: T.InstancedMesh;
function breakable(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  height: number,
  build: () => void,
) {
  const first = batch.get(box)?.length ?? 0;
  build();
  const parts = batch.get(box)!.slice(first);
  obstacles.add(w < 1 ? "post" : "house", x, z, w, d, height, (a) => {
    const axis = new T.Vector3(-Math.cos(a), 0, -Math.sin(a));
    const origin = new T.Matrix4().makeTranslation(-x, -y, -z);
    const transform = new T.Matrix4(),
      m = new T.Matrix4();
    falling.push({
      age: 0,
      apply(t) {
        const angle = (t * t * Math.PI) / 2;
        transform
          .makeRotationAxis(axis, angle)
          .setPosition(x, y - Math.sin(angle) * Math.min(w, d) * 0.45, z)
          .multiply(origin);
        parts.forEach((part, i) =>
          boxes.setMatrixAt(
            first + i,
            m.multiplyMatrices(transform, part.matrix),
          ),
        );
        boxes.instanceMatrix.needsUpdate = true;
      },
    });
  });
}
const batch = new Map<T.BufferGeometry, T.Object3D[]>();
function shape(
  parent: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  g: T.BufferGeometry = box,
  a = 0,
) {
  const m =
    parent === scene
      ? new T.Object3D()
      : new T.Mesh(
          g,
          new T.MeshStandardMaterial({ color: c, flatShading: true }),
        );
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.rotation.y = -a;
  if (parent === scene) {
    if (!batch.has(g)) batch.set(g, []);
    batch.get(g)!.push(m);
    m.userData.col = c;
  } else parent.add(m);
  return m;
}
let seed = 345;
// Keep the villages clear of the racing line and the shortcut.
const villages = adventure
  ? [
      [28, 42],
      [126, -509],
      [540, 300],
      [315, 325],
    ]
  : [
      [-33, -52],
      [89, -131],
      [188, 118],
    ];
function villageSite(x: number, z: number) {
  return villages.some(
    ([cx, cz]) => Math.abs(x - cx) < 33 && Math.abs(z - cz) < 25,
  );
}
if (!peckham)
  for (const [cx, cz] of villages) {
    for (let i = 0; i < 6; i++) {
      const x = cx + ((i % 3) - 1) * 18,
        z = cz + (i < 3 ? -10 : 10);
      if (
        samples.some((p) => Math.hypot(p.x - x, p.z - z) < 17) ||
        Math.abs(slope(z)) > 0.24
      )
        continue;
      const y = altitude(z),
        h = 6 + (i % 3) * 1.3;
      breakable(x, y, z, 5.5, 5, h + 2, () => {
        const roof = [0xaf3823, 0x235977, 0x704137][i % 3];
        shape(scene, 0xffe0a4, x, y + h / 2 - 0.75, z, 11, h + 1.5, 10);
        shape(scene, 0x874c32, x, y + h - 1, z, 11.3, 2, 10.3);
        for (const side of [-1, 1]) {
          shape(
            scene,
            roof,
            x + side * 3,
            y + h + 1.4,
            z,
            7.6,
            0.9,
            12,
          ).rotation.z = -side * 0.45;
          for (const k of [-3, 0, 3]) {
            shape(scene, 0x234254, x + side * 5.55, y + 3, z + k, 0.3, 2, 1.8);
            shape(scene, 0xffc865, x + k, y + 3, z + side * 5.05, 1.8, 2, 0.25);
          }
        }
        shape(scene, 0x75493a, x + 3, y + h + 2, z + 2, 1.4, 5, 1.4);
      });
    }
  }
// A pair of gondolas travels in opposite directions over the line.
const cableZ = adventure ? -389 : -91;
const cableHeight = (x: number) => (adventure ? 83 : 36) + x * 0.09;
const cabins: T.Group[] = [];
if (!peckham)
  for (const side of [-1, 1]) {
    const x = side * 85,
      y = cableHeight(x),
      z = cableZ + side * 6;
    shape(scene, ink, x, y / 2, cableZ, 1.5, y, 1.5);
    shape(scene, ink, x, y, cableZ, 2, 1.5, 16);
    shape(scene, ink, 0, cableHeight(0), z, 172, 0.28, 0.28).rotation.z =
      Math.atan(0.09);
    const cabin = new T.Group();
    shape(cabin, ink, 0, -2, 0, 0.3, 4, 0.3);
    shape(cabin, side === 1 ? red : gold, 0, -6, 0, 6, 5, 4.8);
    shape(cabin, ink, 0, -5.4, 0, 6.1, 2.6, 4.9);
    shape(cabin, white, 0, -3.6, 0, 6.4, 0.45, 5);
    for (const k of [-1, 1]) shape(cabin, white, k, -5.4, 0, 0.18, 2.6, 5);
    scene.add(cabin);
    cabins.push(cabin);
  }
const foam: T.Object3D[] = [];
if (adventure) {
  for (const side of [-1, 1]) {
    const x = side * 43;
    for (let k = -3; k <= 3; k++) {
      shape(
        scene,
        k % 2 ? 0x85ecff : 0x44cdef,
        x + k * 2,
        24,
        -435 + Math.abs(k) * 0.5,
        2.3,
        49,
        4,
      );
      shape(scene, 0x76dff4, x + k * 2, 48.12, -453, 2.2, 0.5, 34);
    }
    for (let i = 0; i < 15; i++)
      shape(
        scene,
        0xe5ffff,
        x + rand() * 17 - 8,
        1,
        -431 + rand() * 6,
        6,
        2 + rand() * 3,
        6,
        ball,
      );
    for (let i = 0; i < 12; i++) {
      const drop = new T.Mesh(
        box,
        new T.MeshBasicMaterial({ color: 0xeeffff }),
      );
      drop.position.set(x + rand() * 12 - 6, 0, -431);
      drop.scale.set(0.75, 3, 0.5);
      scene.add(drop);
      foam.push(drop);
    }
  }
}
export function animateScenery(seconds: number) {
  cabins.forEach((c, i) => {
    const side = i ? 1 : -1,
      x = side * 80 * Math.sin(seconds * 0.12);
    c.position.set(x, cableHeight(x), cableZ + side * 6);
  });
  foam.forEach((p, i) => (p.position.y = 47 - ((seconds * 24 + i * 13) % 44)));
}

function rand() {
  return (seed = (seed * 16807) % 2147483647) / 2147483647;
}
// Join adjacent strips at shared heights, batching the roads and hills
// into one mesh per colour. Two triangles per strip keep this cheap on phones.
const surfaces = new Map<number, number[]>();
function ribbon(
  color: number,
  x: number,
  w: number,
  from: number,
  to: number,
  offset: number,
) {
  const vertices = surfaces.get(color) ?? [];
  surfaces.set(color, vertices);
  const left = x - w / 2,
    right = x + w / 2;
  for (let z = from; z < to; z += 2) {
    const y = altitude(z) + offset,
      next = altitude(z + 2) + offset;
    vertices.push(
      left,
      y,
      z,
      left,
      next,
      z + 2,
      right,
      y,
      z,
      right,
      y,
      z,
      left,
      next,
      z + 2,
      right,
      next,
      z + 2,
    );
  }
}
// Reuse each tree's seeded size, keeping every course layout repeatable.
// Pale saplings boost speed. Broad, dark trunks stop the engine.
function trunk(
  x: number,
  z: number,
  base: number,
  height: number,
  size: number,
  visible: number,
) {
  const radius = Math.max(0.08, Math.min(1.2, (size - 6) / 8));
  const bounce = treeRebound(radius);
  const boost = bounce > 1;
  const bark = boost ? 0xffd58a : bounce === 0 ? 0x43261f : 0x774733;
  obstacles.add("tree", x, z, radius, radius, height);
  shape(
    scene,
    bark,
    x,
    base + visible / 2 - 0.2,
    z,
    2 * radius,
    visible + 0.4,
    2 * radius,
  );
  return boost ? 0x9cda46 : bounce === 0 ? 0x135448 : undefined;
}
function pine(x: number, z: number, h: number, foliage: number) {
  const ground = altitude(z);
  const tint = trunk(x, z, ground, h, h, h * 0.52);
  const width = h * 0.48;
  shape(scene, 0x106150, x, ground + h * 0.52, z, width, h * 0.56, width, cone);
  shape(
    scene,
    tint ?? foliage,
    x,
    ground + h * 0.79,
    z,
    width * 0.8,
    h * 0.54,
    width * 0.8,
    cone,
  );
}
// Load only the selected landscape.
if (peckham) london();
else {
  if (adventure) {
    shape(scene, 0x8fc856, 100, -1, -623, 2400, 2, 1154);
    ribbon(0x8fc856, 100, 2400, -46, 1200, 0);
  } else ribbon(0x8fc856, 100, 2400, -1200, 1200, 0);
  for (let i = 0; i < 65; i++) {
    const a = i * 2.4,
      r = (adventure ? 860 : 350) + rand() * 160,
      x = (adventure ? 320 : 110) + r * Math.cos(a),
      z = r * Math.sin(a),
      h = 85 + rand() * 210;
    shape(
      scene,
      i % 2 ? 0x567a90 : 0x66879c,
      x,
      h / 2 - 3,
      z,
      230,
      h,
      230,
      cone,
    );
    shape(scene, 0xf5ffff, x, h * 0.83 - 2, z, 80, h * 0.35, 80, cone);
    shape(scene, 0x478659, x, h * 0.09 - 10, z, 225, h * 0.24, 225, ball);
    shape(
      scene,
      0xffffff,
      x * 0.65,
      Math.max(55 + rand() * 55, altitude(z * 0.65) + 25),
      z * 0.65,
      65,
      9,
      23,
      ball,
    );
  }
  for (let i = 0; i < (adventure ? 3500 : 1500); i++) {
    let x = rand() * (adventure ? 1060 : 620) - 200,
      z = adventure ? rand() * 1360 - 740 : rand() * 590 - 295;
    if (
      (adventure && (z < -45 || (x > 590 && Math.abs(z) < 250))) ||
      villageSite(x, z) ||
      samples.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 144) ||
      (x > 95 && x < 250 && Math.abs(z) < 95)
    )
      continue;
    const h = 3 + rand() * 14,
      ground = altitude(z);
    pine(x, z, h, i % 2 ? 0x219060 : 0x287860);
    shape(
      scene,
      0x739d48,
      x,
      ground + 0.01,
      z,
      h * 0.7,
      0.04,
      h * 0.45,
      round,
    ).rotation.x = Math.atan(slope(z));
  }
  if (adventure) {
    // Raised mountain shelf cut by the lake.
    for (let z = -840; z < -45; z += 2) {
      const h = altitude(z);
      if (z < -282 && z > -438) {
        shape(scene, 0x13b8c9, 0, 0.15, z, 570, 0.3, 2.1);
        for (const side of [-1, 1])
          shape(scene, 0x537875, side * 650, h / 2, z, 730, h, 2.1);
      } else {
        shape(scene, 0x78b65a, 250, h - 0.18, z, 1900, 0.32, 2.18).rotation.x =
          Math.atan(slope(z));
        if (z === -282 || z === -438)
          shape(scene, 0x526778, 0, h / 2 - 0.1, z, 570, h - 0.2, 2);
      }
    }
    for (let i = 0; i < 34; i++) {
      const x = (i % 2 ? 1 : -1) * (110 + rand() * 170),
        z = -505 - rand() * 62,
        h = 50 + rand() * 108;
      if (x > 0) continue;
      shape(scene, 0x526579, x, 47 + h / 2, z, 105, h, 105, cone);
      shape(scene, 0xf8fcff, x, 47 + h * 0.85, z, 32, h * 0.31, 32, cone);
    }
    for (let i = 0; i < 700; i++) {
      const x = rand() * 1020 - 180,
        z = -690 + rand() * 610;
      if (
        (z < -282 && z > -438 && x < 290) ||
        villageSite(x, z) ||
        samples.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 380) ||
        (x > 610 && x < 700 && z > -230)
      )
        continue;
      pine(x, z, rand() * 12 + 6, 0x337957);
    }
    for (let i = 0; i < 120; i++) {
      const x = rand() * 540 - 270,
        z = -290 - rand() * 140;
      shape(scene, 0x7ce4e9, x, 0.34, z, rand() * 13, 0.06, 0.45);
    }
    for (let i = 0; i < 17; i++) {
      const h = 40 + rand() * 56;
      shape(scene, 0x596a79, 240 + i * 10, 65 + h / 2, -591, 60, h, 76, cone);
    }
    // Mark the downhill shortcut with pairs of turquoise flags.
    for (let z = -170; z < 160; z += 12)
      for (const side of [-1, 1]) {
        const x = 655 + side * 9;
        shape(scene, ink, x, altitude(z) + 1.5, z, 0.15, 3, 0.15);
        shape(scene, 0x00ffe5, x, altitude(z) + 3, z, 2, 0.95, 0.2);
      }
  }
}
// Rails, wheels and carriages share one frame. The ballast raises the
// centre enough for the low edge to clear the hillside in either turn.
function trackFrame({ z, a, roll = 0 }: Pose) {
  const grade = slope(z),
    pitch = Math.atan(grade * Math.cos(a));
  const lift = 2.15 * Math.abs(Math.sin(roll) - grade * Math.sin(a));
  return {
    height: altitude(z) + lift,
    rotation: new T.Euler(pitch, -a, -roll, "YXZ"),
  };
}
function trackParts(p: Pose) {
  const { height, rotation } = trackFrame(p);
  return (
    color: number,
    side: number,
    up: number,
    w: number,
    h: number,
    d: number,
  ) => {
    const m = shape(scene, color, side, up, 0, w, h, d);
    m.position.applyEuler(rotation);
    m.position.x += p.x;
    m.position.y += height;
    m.position.z += p.z;
    m.rotation.copy(rotation);
    return m;
  };
}
samples.forEach((p, i) => {
  const { x, z, a, roll = 0 } = p;
  const h = altitude(z);
  if (adventure && i >= gap && i < gap + 16) return;
  const part = trackParts(p);
  if (peckham) {
    if (i >= 40 && i < 280) {
      const express = trackParts(expressPose(i));
      express(0x48535e, 0, -1.05, 7, 2, 1.3);
      express(0x544039, 0, 0.11, 3.4, 0.14, 0.42);
      for (const k of [-1, 1]) express(0x51ffdb, k, 0.22, 0.2, 0.2, 1.25);
    }
    part(0x884439, 0, -1, 11, 2, 1.32);
    if (i % 12 === 0) {
      part(0x934c39, 0, -2.25, 8, 1, 3);
      shape(scene, 0x934c39, x, h - 5.5, z, 5, 8, 3, box, a);
    }
    for (const side of [-1, 1])
      if (side < 0 || i < 40 || i > 280)
        part(0x42525b, side * 5, -0.08, 0.4, 0.7, 1.28);
  }
  if (adventure && i >= 282 && i < 438) {
    part(0x435269, 0, -0.95, 8, 1.85, 1.1);
    if (i % 18 === 0) shape(scene, 0xa49d90, x, h / 2 - 1, z, 5, h, 4);
    for (const k of [-1, 1])
      part(i % 4 < 2 ? gold : ink, k * 3.8, 0.35, 0.36, 0.7, 1.05);
    if (i >= 318 && i < 346) part(0xffba00, 0, 0.23, 3, 0.04, 0.45);
  }
  if (tunnel(x, z)) {
    part(0x142134, 0, 18, 34, 3, 1.3);
    for (const side of [-1, 1]) {
      part(0x1b283d, side * 16, 8, 2, 17, 1.3);
      if (i % 10 === 0) part(0xffd374, side * 14.8, 6, 0.6, 1, 3);
    }
  }
  if (!peckham && !(adventure && i >= 282 && i < 438))
    part(0x786b5d, 0, -1.15, 4, 2.32, 1.28);
  part(0x948574, 0, 0.025, 4, 0.08, 1.26);
  if (Math.abs(roll) > 0.135)
    part(
      i % 6 < 3 ? white : red,
      -Math.sign(roll) * 1.83,
      0.095,
      0.34,
      0.1,
      1.25,
    );
  part(0x684539, 0, 0.115, 3.4, 0.14, 0.42);
  for (const k of [-1, 1]) {
    part(0xb3c0c6, k, 0.21, 0.16, 0.19, 1.12);
    if (i % 10 === 0 && !(peckham && k > 0 && i >= 40 && i <= 280)) {
      const px = x + k * 4 * Math.cos(a),
        pz = z + k * 4 * Math.sin(a);
      const base = altitude(pz);
      breakable(px, base, pz, 0.08, 0.08, 1, () =>
        shape(scene, 0xf9dc63, px, base + 0.48, pz, 0.16, 1, 0.16, box, a),
      );
    }
  }
});
function board(label: string, x: number, y: number, z: number, a = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 132;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#102d46";
  ctx.fillRect(0, 0, 768, 132);
  ctx.fillStyle = "#ffad35";
  ctx.fillRect(0, 118, 768, 14);
  ctx.fillStyle = "white";
  ctx.font = "bold 78px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, 384, 88, 720);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(
    new T.PlaneGeometry(14, 2.4),
    new T.MeshBasicMaterial({ map }),
  );
  sign.rotation.y = -a;
  sign.position.set(x, y, z);
  scene.add(sign);
}

const names = peckham
  ? ["Denmark Hill", "Brixton", "Dulwich", "The Rye", "Peckham Rye"]
  : adventure
    ? ["Summit", "Glacier", "Pine Ridge", "Lake End", "Valley"]
    : ["North Peak", "Timber Mill", "High Meadow", "West Vale", "Alpine Base"];
gates.forEach(({ x, z, a }, i) => {
  const y = altitude(z);
  for (const side of [-1, 1]) {
    function platform(
      c: number,
      l: number,
      f: number,
      h: number,
      w: number,
      height: number,
      d: number,
    ) {
      const px = x + side * l * Math.cos(a) + f * Math.sin(a),
        pz = z + side * l * Math.sin(a) - f * Math.cos(a);
      shape(
        scene,
        c,
        px,
        y + h + f * slope(z) * Math.cos(a),
        pz,
        w,
        height,
        d,
        box,
        a,
      ).rotation.set(Math.atan(slope(z) * Math.cos(a)), -a, 0, "YXZ");
    }
    platform(0x93877b, 6, 0, 0.15, 5, 1, 24);
    platform(gold, 3.8, 0, 0.68, 0.3, 0.08, 24);
    platform(peckham ? 0x206468 : red, 6, 0, 5.8, 5.4, 0.5, 21);
    platform(white, 6, 0, 5.46, 5.2, 0.2, 21);
    for (const f of [-9, 0, 9]) platform(ink, 7, f, 3, 0.34, 5.6, 0.34);
    platform(ink, 5.7, 0, 6.3, 0.35, 2, 0.35);
  }
  board(
    (i === 4 ? "FINISH" : "0" + (i + 1)) + "  ·  " + names[i],
    x,
    y + 7.3,
    z,
    a,
  );
});
surfaces.forEach((positions, color) => {
  const surface = new T.BufferGeometry();
  surface.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  surface.computeVertexNormals();
  scene.add(
    new T.Mesh(
      surface,
      new T.MeshStandardMaterial({ color, flatShading: true }),
    ),
  );
});
surfaces.clear();
batch.forEach((list, g) => {
  const mesh = new T.InstancedMesh(
    g,
    new T.MeshStandardMaterial({ flatShading: true }),
    list.length,
  );
  list.forEach((o, i) => {
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, new T.Color(o.userData.col));
  });
  if (g === box) boxes = mesh;
  scene.add(mesh);
});
function vehicle(engine: boolean) {
  const t = new T.Group();
  const part = shape.bind(null, t);
  part(ink, 0, 0.88, 0, 2.7, 0.46, 5.6);
  part(red, 0, 1.19, 0, 2.85, 0.26, 5.8);
  for (const side of [-1, 1])
    for (const z of [-1.95, 0, 1.95]) {
      for (const [radius, col, offset] of [
        [1.35, ink, 1.24],
        [1.08, red, 1.39],
        [0.44, gold, 1.53],
      ])
        part(
          col,
          side * offset,
          0.94,
          z,
          radius,
          0.26,
          radius,
          round,
        ).rotation.z = Math.PI / 2;
      part(white, side * 1.66, 0.85, 0, 0.09, 0.16, 4.1);
    }
  if (engine) {
    for (const [z, r, d, c] of [
      [-1, 1.93, 3.5, red],
      [-2.76, 1.86, 0.26, ink],
      [-2.92, 1.45, 0.15, gold],
      [-3, 0.92, 0.15, ink],
      [-2.2, 2, 0.17, gold],
      [-0.3, 2, 0.17, gold],
    ])
      part(c, 0, 2.25, z, r, d, r, round).rotation.x = Math.PI / 2;
    part(ink, 0, 3.55, -2, 0.67, 1.25, 0.67, round);
    part(gold, 0, 4, -2, 1, 0.28, 1, round);
    part(white, 0, 3.26, -2.8, 0.61, 0.61, 0.61, ball);
  }
  const z = engine ? 1.66 : 0,
    d = engine ? 2.17 : 5.45;
  part(engine ? red : 0x00758a, 0, 2.45, z, 2.68, 2.35, d);
  part(gold, 0, 2.09, z, 2.76, 0.17, d + 0.04);
  for (let j = 0; j < (engine ? 1 : 3); j++)
    part(
      0x133950,
      0,
      2.94,
      z + (j - (engine ? 0 : 1)) * 1.74,
      2.72,
      1.08,
      1.34,
    );
  for (const k of [-1, 1]) part(ink, k * 0.66, 2.98, z, 0.92, 0.93, d + 0.05);
  part(ink, 0, 3.78, z, 3.1, 0.36, d + 0.38);
  part(ink, 0, 2, 3.22, 0.27, 0.27, 1.26);
  if (!engine) part(ink, 0, 2, -3.22, 0.27, 0.27, 1.26);
  part(0x101b27, 0, 0.055, 0, 3.7, 0.05, 6.7, round);
  scene.add(t);
  return t;
}
export const cars = [vehicle(true), vehicle(false), vehicle(false)];
export const ghost = cars[0].clone();
ghost.traverse((o) => {
  if (o instanceof T.Mesh)
    o.material = new T.MeshBasicMaterial({
      color: 0xaaffff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
});
scene.add(ghost);
export function place(o: T.Object3D, p: Pose) {
  const { height, rotation } = trackFrame(p);
  o.position.set(p.x, p.y + height, p.z);
  o.rotation.copy(rotation);
  // Rotate around the loaded wheels in the already banked track frame.
  const lean = p.lean ?? 0;
  const pivot = Math.sign(lean) * 1.22;
  if (lean) {
    o.translateX(pivot).translateY(0.29);
    o.rotateZ(-lean);
    o.translateY(-0.29).translateX(-pivot);
  }
  // Counter-rotate the flat shadow so it stays on the track during a stunt.
  const shadow = o.children.at(-1);
  if (shadow) {
    shadow.rotation.z = lean;
    shadow.position.set(pivot, 0.29, 0);
    shadow.translateX(-pivot).translateY(0.055 - 0.29 - p.y);
  }
}
export function title() {
  if (peckham) {
    cars.forEach((o, i) => place(o, rail(2 - i * 7.4)));
    camera.position.set(-2, 3.4, -13);
    camera.lookAt(-3, 2, 0);
    return;
  }
  cars.forEach((o, i) => place(o, rail(22 - i * 7.4)));
  camera.position.set(10, 4.5, -30);
  camera.lookAt(0, 2, -16);
}

// Keep the street grid eight metres below the undulating viaduct.
function london() {
  function block(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    g: T.BufferGeometry = box,
  ) {
    return shape(scene, c, x, y + altitude(z), z, w, h, d, g);
  }
  scene.background = new T.Color(0xffd9ac);
  scene.fog = new T.FogExp2(0xffdfbb, 0.0038);
  ribbon(0x82966b, -120, 2200, -1100, 1100, -8);
  board("Victoria  ↑", -12, 4 + altitude(-104), -104);
  for (const side of [-1, 1])
    block(ink, -12 + side * 6, -2, -104, 0.4, 12, 0.4);
  // Rye Lane buses, terraced streets and the open common.
  for (let z = -600; z < 340; z += 64) {
    ribbon(0x63636a, -120, 1100, z - 7, z + 7, -7.93);
    for (let x = -565; x < 345; x += 40)
      block(white, x, -7.88, z, 6, 0.03, 0.23);
    for (let x = -450; x < 280; x += 140) {
      block(red, x, -5, z + 3, 14, 6, 4);
      for (const y of [-5.9, -3]) block(ink, x, y, z + 3, 14.1, 1.5, 4.1);
      block(white, x, -1.95, z + 3, 14, 0.14, 4);
      for (const k of [-4, 4])
        block(ink, x + k, -7.3, z + 3, 1.8, 1.8, 4.25, ball);
    }
  }
  const near = samples.filter((_, i) => i % 6 === 0);
  for (let x = -486; x < 265; x += 54) {
    ribbon(0x63636a, x - 27, 10, -620, 380, -7.96);
    for (let z = -568; z < 320; z += 64) {
      const park = x <= -162 && z > 0 && z < 250;
      const clear = near.every(
        (p) => (p.x - x) ** 2 + (p.z - z) ** 2 > 38 ** 2,
      );
      if (!clear || park) {
        for (let i = 0; i < 9; i++) {
          const tx = x + rand() * 40 - 20,
            tz = z + rand() * 39 - 20;
          if (near.some((p) => (p.x - tx) ** 2 + (p.z - tz) ** 2 < 15 ** 2))
            continue;
          const foliage = rand() < 0.5 ? 0x419568 : 0x91b542;
          const size = rand();
          const width = 4 + 5 * size;
          const tint = trunk(
            tx,
            tz,
            altitude(tz) - 8,
            5,
            4 + 14 * size,
            12 + size * 2,
          );
          block(
            tint ?? foliage,
            tx,
            4 + 2 * size,
            tz,
            width,
            width,
            width,
            ball,
          );
        }
        continue;
      }
      if (x === 54 && z === 8) continue;
      const tall = rand() < 0.13;
      const h = tall ? 24 + rand() * 22 : 9 + rand() * 5;
      const brick = [0xb16449, 0xcc905d, 0xe9bb87, 0x9e5145][
        Math.floor(rand() * 4)
      ];
      for (const side of [-1, 1]) {
        const cz = z + side * 12;
        breakable(x, altitude(cz) - 8, cz, 20.5, 7, h - 6, () => {
          block(brick, x, h / 2 - 9, cz, 41, h + 2, 14);
          block(0x414052, x, h - 7, cz, 42, 2, 15);
          for (let j = -16; j <= 16; j += 8) {
            block(brick, x + j, h - 5, cz, 1.6, 3, 2);
            for (let y = -5; y < h - 8; y += 4)
              block(
                rand() < 0.18 ? 0xffdf93 : 0x364657,
                x + j,
                y + altitude(cz) - altitude(cz + side * 7),
                cz + side * 7,
                4,
                2.1,
                0.28,
              );
          }
        });
      }
    }
  }
  // Peckham Library's green cantilever, orange rooftop pod and splayed stilts.
  block(0x218f83, 65, 4, 4, 14, 24, 26);
  block(0x31b6a3, 50, 14, 4, 42, 10, 28);
  block(0x164455, 50, 15, 4, 42.2, 4, 28.2);
  block(0xff6923, 48, 19, 4, 18, 9, 12, ball);
  for (const z of [-6, 1, 10])
    block(ink, 38, 0.6, z, 1, 18, 1).rotation.z = z === 1 ? 0.3 : -0.3;
  board("L I B R A R Y", 46, 15, 18.2);
  // Glass spire across the rooftops and Battersea's four fluted chimneys.
  block(0x81b3c4, 246, 72, -161, 51, 160, 51, new T.ConeGeometry(0.5, 1, 4));
  block(0x994433, -74, 14, -607, 96, 44, 58);
  for (const x of [-113, -35]) {
    block(0xbf6040, x, 17, -607, 20, 50, 66);
    for (const z of [-631, -583]) {
      block(0xf6e7c8, x, 63, z, 9, 47, 9, round);
      block(white, x, 86, z, 10, 2, 10, round);
    }
  }
}
