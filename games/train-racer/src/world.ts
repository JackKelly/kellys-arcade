import * as T from "three";
import { config, samples, gates, rail, type Pose } from "./race";
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.1, 1100),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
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
function rand() {
  return (seed = (seed * 16807) % 2147483647) / 2147483647;
}
shape(scene, 0x8fc856, 100, -1, 0, 2400, 2, 2400);
for (let i = 0; i < 65; i++) {
  const a = i * 2.4,
    r = 350 + rand() * 160,
    x = 110 + r * Math.cos(a),
    z = r * Math.sin(a),
    h = 85 + rand() * 210;
  shape(scene, i % 2 ? 0x567a90 : 0x66879c, x, h / 2 - 3, z, 230, h, 230, cone);
  shape(scene, 0xf5ffff, x, h * 0.83 - 2, z, 80, h * 0.35, 80, cone);
  shape(scene, 0x478659, x, h * 0.09 - 10, z, 225, h * 0.24, 225, ball);
  shape(scene, 0xffffff, x * 0.65, 55 + rand() * 55, z * 0.65, 65, 9, 23, ball);
}
for (let i = 0; i < 1500; i++) {
  let x = rand() * 620 - 200,
    z = rand() * 590 - 295;
  if (
    samples.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 144) ||
    (x > 95 && x < 250 && Math.abs(z) < 95)
  )
    continue;
  const h = 3 + rand() * 14;
  shape(scene, 0x704434, x, h * 0.16, z, 0.6, h * 0.32, 0.6);
  shape(scene, 0x106150, x, h * 0.46, z, h * 0.54, h * 0.68, h * 0.54, cone);
  shape(
    scene,
    i % 2 ? 0x219060 : 0x287860,
    x,
    h * 0.75,
    z,
    h * 0.42,
    h * 0.62,
    h * 0.42,
    cone,
  );
  shape(scene, 0x739d48, x, 0.01, z, h * 0.7, 0.04, h * 0.45, round);
}
samples.forEach(({ x, z, a }, i) => {
  shape(scene, 0x948574, x, 0.025, z, 4, 0.08, 1.15, box, a);
  shape(scene, 0x684539, x, 0.115, z, 3.4, 0.14, 0.42, box, a);
  for (const k of [-1, 1]) {
    shape(
      scene,
      0xb3c0c6,
      x + k * Math.cos(a),
      0.21,
      z + k * Math.sin(a),
      0.16,
      0.19,
      1.09,
      box,
      a,
    );
    if (i % 10 === 0)
      shape(
        scene,
        0xf9dc63,
        x + k * 4 * Math.cos(a),
        0.48,
        z + k * 4 * Math.sin(a),
        0.16,
        1,
        0.16,
      );
  }
});
gates.forEach(({ x, z, a }, i) => {
  for (const k of [-1, 1])
    for (let j = 0; j < 14; j++)
      shape(
        scene,
        j % 2 ? ink : gold,
        x + k * 5.8 * Math.cos(a),
        j + 0.5,
        z + k * 5.8 * Math.sin(a),
        0.6,
        1,
        0.6,
        box,
        a,
      );
  for (let j = -6; j <= 6; j++)
    shape(
      scene,
      j % 2 ? white : i === 4 ? ink : red,
      x + j * Math.cos(a),
      14,
      z + j * Math.sin(a),
      1,
      1.1,
      0.8,
      box,
      a,
    );
});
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
  o.position.set(p.x, p.y, p.z);
  o.rotation.set(0, -p.a, 0);
}
export function title() {
  cars.forEach((o, i) => place(o, rail(22 - i * 7.4)));
  camera.position.set(10, 4.5, -30);
  camera.lookAt(0, 2, -16);
}
