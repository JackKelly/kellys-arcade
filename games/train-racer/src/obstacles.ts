import type { Pose } from "./race";
export type Kind = "tree" | "house" | "post";
// Tree hitboxes use the same half-width as the visible trunk.
export function treeRebound(radius: number) {
  return Math.max(0, Math.min(1.4, 1.5 - radius * 1.25));
}
export class Obstacles {
  private cells = new Map<
    string,
    {
      x: number;
      z: number;
      w: number;
      d: number;
      height: number;
      kind: Kind;
      fall?: (a: number) => void;
      down: boolean;
    }[]
  >();
  private fallen: { down: boolean }[] = [];
  add(
    kind: Kind,
    x: number,
    z: number,
    w: number,
    d: number,
    height: number,
    fall?: (a: number) => void,
  ) {
    const item = { x, z, w, d, height, kind, fall, down: false };
    // Index every cell reachable by the engine's rounded nose.
    for (
      let i = Math.floor((x - w - 4) / 24);
      i <= Math.floor((x + w + 4) / 24);
      i++
    )
      for (
        let j = Math.floor((z - d - 4) / 24);
        j <= Math.floor((z + d + 4) / 24);
        j++
      ) {
        const key = i + "," + j;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key)!.push(item);
      }
  }
  reset() {
    for (const item of this.fallen) item.down = false;
    this.fallen = [];
  }
  private contact(p: Pose, tree: boolean) {
    const items = this.cells.get(
      Math.floor(p.x / 24) + "," + Math.floor(p.z / 24),
    );
    if (!items) return;
    const a = p.a;
    for (const o of items) {
      if ((o.kind === "tree") !== tree || o.down || p.y > o.height) continue;
      for (const offset of [1.6, 0, -1.6]) {
        const dx = Math.max(
          0,
          Math.abs(p.x + offset * Math.sin(a) - o.x) - o.w,
        );
        const dz = Math.max(
          0,
          Math.abs(p.z - offset * Math.cos(a) - o.z) - o.d,
        );
        if (dx * dx + dz * dz <= 1.5 ** 2) return o;
      }
    }
  }
  touchesTree(p: Pose) {
    return !!this.contact(p, true);
  }
  hit(p: Pose, v: number) {
    if (!v) return;
    const tree = this.contact(p, true);
    if (tree) return tree;
    const item = this.contact(p, false);
    if (!item) return;
    item.down = true;
    this.fallen.push(item);
    item.fall?.(p.a + (v < 0 ? Math.PI : 0));
    return item;
  }
}
