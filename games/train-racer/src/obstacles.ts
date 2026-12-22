import type { Pose } from "./race";
export type Kind = "tree" | "house" | "post";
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
  hit(p: Pose, v: number) {
    const items = this.cells.get(
      Math.floor(p.x / 24) + "," + Math.floor(p.z / 24),
    );
    if (!items || !v) return;
    const a = p.a + (v < 0 ? Math.PI : 0);
    for (const o of items) {
      if (o.down || p.y > o.height) continue;
      for (const offset of [1.6, 0, -1.6]) {
        const dx = Math.max(
          0,
          Math.abs(p.x + offset * Math.sin(a) - o.x) - o.w,
        );
        const dz = Math.max(
          0,
          Math.abs(p.z - offset * Math.cos(a) - o.z) - o.d,
        );
        if (dx * dx + dz * dz > 1.5 ** 2) continue;
        if (o.kind !== "tree") {
          o.down = true;
          this.fallen.push(o);
          o.fall?.(a);
        }
        return o.kind;
      }
    }
  }
}
