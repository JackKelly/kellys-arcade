import { CatmullRomCurve3, Vector3 } from "three";
export const config = {
  paint: 0xe32d20,
  speed: 52,
  thrust: 14,
  brake: 32,
  grip: 35,
  jump: 10,
  gravity: 21,
  capture: 4,
  dt: 1 / 60,
};
export const route = new CatmullRomCurve3(
  [
    [0, 0],
    [0, -100],
    [35, -170],
    [135, -210],
    [220, -170],
    [220, -95],
    [132, -60],
    [112, -20],
    [155, 24],
    [244, 60],
    [255, 135],
    [170, 190],
    [45, 164],
    [0, 100],
  ].map(([x, z]) => new Vector3(x, 0, z)),
  true,
);
route.arcLengthDivisions = 3000;
export const length = Math.round(route.getLength());
export const wrap = (s: number) => ((s % length) + length) % length;
export function rail(s: number) {
  const t = wrap(s) / length,
    p = route.getPointAt(t),
    d = route.getTangentAt(t);
  return { x: p.x, z: p.z, a: Math.atan2(d.x, -d.z), y: 0 };
}
export function limit(s: number) {
  const turn = Math.abs(Math.sin(rail(s + 4).a - rail(s - 4).a)) / 8;
  return Math.max(
    34,
    Math.sqrt((wrap(s) < length * 0.37 ? 120 : config.grip) / turn),
  );
}
export const gates = [0.19, 0.375, 0.65, 0.86, 1].map((f) => rail(length * f));
export type Pose = ReturnType<typeof rail>;
export class Race {
  p = rail(0);
  s = 0;
  v = 0;
  vy = 0;
  free = false;
  cool = 0;
  ticks = 0;
  cp = 0;
  splits: number[] = [];
  history: Pose[] = [];
  respawn() {
    this.s = ([0, 0.19, 0.375, 0.65, 0.86][this.cp] ?? 0) * length;
    this.p = rail(this.s);
    this.free = false;
    this.v = this.vy = this.cool = 0;
  }
  step(throttle: number, steer = 0, hop = false) {
    if (this.cp === 5) return;
    const c = config,
      h = c.dt;
    this.ticks++;
    this.cool = Math.max(0, this.cool - h);
    this.v = Math.max(
      -12,
      Math.min(
        c.speed,
        this.v +
          h *
            (throttle * (throttle < 0 ? c.brake : c.thrust) -
              this.v * (this.free ? 0.28 : 0.034)),
      ),
    );
    if (!this.free && ((hop && !this.cool) || this.v > limit(this.s))) {
      this.free = true;
      this.vy = hop ? c.jump : 4;
      this.cool = 1.3;
    }
    if (!this.free) {
      this.s += this.v * h;
      this.p = rail(this.s);
    } else {
      const p = this.p;
      p.a += steer * h * (p.y > 0 ? 1 : 1.95);
      p.x += Math.sin(p.a) * this.v * h;
      p.z -= Math.cos(p.a) * this.v * h;
      this.vy -= c.gravity * h;
      p.y = Math.max(0, p.y + this.vy * h);
      if (!p.y) {
        let best = c.capture;
        for (let i = 0; i < samples.length; i++) {
          const r = samples[i],
            dist = Math.hypot(r.x - p.x, r.z - p.z);
          if (dist < best && Math.cos(r.a - p.a) > 0.58) {
            best = dist;
            this.s = i;
            this.free = false;
          }
        }
        if (!this.free) this.p = rail(this.s);
      }
    }
    const gate = gates[this.cp];
    if (
      Math.hypot(this.p.x - gate.x, this.p.z - gate.z) < 6 &&
      this.v > 0 &&
      Math.cos(this.p.a - gate.a) > 0.3
    ) {
      this.cp++;
      this.splits.push(this.ticks);
    }
    if (this.ticks % 3 === 0 && this.ticks <= 36000)
      this.history.push({ ...this.p });
  }
}
export const samples = Array.from({ length }, (_, i) => rail(i));
