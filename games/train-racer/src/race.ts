import { adventure, points, gap, slope } from "./course";
import { CatmullRomCurve3, Vector3 } from "three";
export const config = {
  paint: 0xe32d20,
  speed: 300 / 3.6,
  thrust: 16,
  brake: 32,
  grip: 35,
  jump: 10,
  gravity: 21,
  crashDelay: 1.15,
  settleTime: 0.55,
  crashRetention: 0.64,
  capture: 6,
  dt: 1 / 60,
};
export const route = new CatmullRomCurve3(
  (adventure
    ? points
    : [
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
      ]
  ).map(([x, z]) => new Vector3(x, 0, z)),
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
const marks = adventure
  ? [205, 1280, 2310, length - 375, length]
  : [0.19, 0.375, 0.65, 0.86, 1].map((f) => length * f);
export const gates = marks.map(rail);
export type Pose = ReturnType<typeof rail>;
export class Race {
  p = rail(0);
  s = 0;
  v = 0;
  vy = 0;
  free = false;
  derailDelay = 0;
  settling = 0;
  offset = { x: 0, z: 0, a: 0 };
  get blend() {
    const t = 1 - this.settling / config.settleTime;
    return t * t * (3 - 2 * t);
  }
  missed = 0;
  cool = 0;
  ticks = 0;
  cp = 0;
  splits: number[] = [];
  history: Pose[] = [];
  respawn() {
    this.s = this.cp ? marks[this.cp - 1] : 0;
    this.p = rail(this.s);
    this.free = false;
    this.settling = this.derailDelay = this.v = this.vy = this.cool = 0;
  }
  step(throttle: number, steer = 0, hop = false) {
    if (this.cp === 5) return;
    const c = config,
      h = c.dt;
    this.ticks++;
    this.missed = Math.max(0, this.missed - h);
    this.cool = Math.max(0, this.cool - h);
    hop = hop && !this.cool;
    this.v = Math.max(
      -12,
      Math.min(
        c.speed,
        this.v +
          h *
            (throttle * (throttle < 0 ? c.brake : c.thrust) -
              this.v * (this.free ? 0.28 : 0.034) -
              24 * slope(this.p.z) * Math.cos(this.p.a)),
      ),
    );
    if (!this.free && !this.settling && (hop || this.v > limit(this.s))) {
      this.free = true;
      if (!hop) this.v *= config.crashRetention;
      this.derailDelay = hop ? 0 : c.crashDelay;
      this.vy = hop ? c.jump : 4;
      this.cool = 1.3;
    }
    if (!this.free) {
      if (this.settling) {
        this.settling = Math.max(0, this.settling - h);
        this.v = Math.min(this.v, limit(this.s) - 3, limit(this.s + 5) - 3);
      }
      this.s += this.v * h;
      this.p = rail(this.s);
      const remaining = 1 - this.blend;
      this.p.x += this.offset.x * remaining;
      this.p.z += this.offset.z * remaining;
      this.p.a += this.offset.a * remaining;
    } else {
      const p = this.p;
      p.a += steer * h * (p.y > 0 ? 1 : 1.95);
      p.x += Math.sin(p.a) * this.v * h;
      p.z -= Math.cos(p.a) * this.v * h;
      this.vy -= c.gravity * h;
      p.y = Math.max(0, p.y + this.vy * h);
      // Give an overspeed derailment time to leave the bend.
      this.derailDelay = Math.max(0, this.derailDelay - h);
      if (!p.y && !this.derailDelay) {
        let best = c.capture,
          nearest = -1;
        for (let i = 0; i < samples.length; i++) {
          const r = samples[i],
            dist = Math.hypot(r.x - p.x, r.z - p.z);
          if (dist < best) {
            best = dist;
            nearest = i;
          }
        }
        if (nearest >= 0) {
          const track = rail(nearest);
          // Crossing the rails catches from either side. Parallel approaches get a wider assist.
          if (best <= 2.5 || Math.cos(track.a - p.a) >= 0.2) {
            this.s = nearest;
            this.free = false;
            // Keep the current pose, then ease the residual distance and shortest yaw onto the moving rail.
            this.settling = c.settleTime;
            const angle = p.a - track.a;
            this.offset = {
              x: p.x - track.x,
              z: p.z - track.z,
              a: Math.atan2(Math.sin(angle), Math.cos(angle)),
            };

            this.vy = 0;
            this.v = Math.min(this.v, limit(this.s) - 3, limit(this.s + 5) - 3);
          }
        }
      }
    }
    if (
      adventure &&
      Math.abs(this.p.x) < 285 &&
      -this.p.z > 282 &&
      -this.p.z < 438 &&
      (Math.abs(this.p.x - rail(-this.p.z).x) > 4 ||
        (-this.p.z >= gap && -this.p.z < gap + 16)) &&
      this.p.y <= 0
    ) {
      this.respawn();
      this.missed = 1.4;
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

const limits = samples.map((_, i) => limit(i));
export function warning(s: number, v: number) {
  if (v <= 0) return "";
  // Measure reaction time remaining before braking must begin.
  let margin = Infinity;
  for (let d = 0; d <= v * 3; d++) {
    const safe = limits[wrap(Math.floor(s) + d)];
    if (v <= safe) continue;
    const braking = (v * v - safe * safe) / (2 * config.brake);
    margin = Math.min(margin, (d - braking) / v);
  }
  return margin < 0.55
    ? "urgent"
    : margin < 1.15
      ? "danger"
      : margin < 2
        ? "caution"
        : "";
}
