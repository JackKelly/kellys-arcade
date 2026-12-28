import {
  peckham,
  londonPoints,
  adventure,
  points,
  gap,
  slope,
  smooth,
} from "./course";
import { Rock, cornerFactor } from "./rock";
import { treeRebound } from "./obstacles";
import { CatmullRomCurve3, Vector3 } from "three";
export const config = {
  paint: 0xe32d20,
  speed: 300 / 3.6,
  balanceSpeed: 360 / 3.6,
  balanceThrust: 8,
  reverseSpeed: 12,
  maxRebound: 450 / 3.6,
  thrust: 16,
  expressThrust: 28,
  launchBoost: 16,
  launchCutoff: 72 / 3.6,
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
  (peckham
    ? londonPoints
    : adventure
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
const marks = adventure
  ? [205, 1280, 2310, length - 375, length]
  : [0.19, 0.375, 0.65, 0.86, 1].map((f) => length * f);
// Measure the change of heading over 32 metres, wrapping across the finish.
// Smooth the transitions so successive coaches follow the same bank.
const headings = Array.from({ length }, (_, i) => {
  const d = route.getTangentAt(i / length);
  return Math.atan2(d.x, -d.z);
});
const turns = headings.map((_, i) => {
  const angle = headings[wrap(i + 16)] - headings[wrap(i - 16)];
  return Math.atan2(Math.sin(angle), Math.cos(angle)) / 32;
});
const banks = turns.map((_, i) => {
  let bend = 0;
  for (let j = -14; j <= 14; j++)
    bend += (turns[wrap(i + j)] * (15 - Math.abs(j))) / 225;
  const distance = Math.min(i, ...marks.map((s) => Math.abs(i - s)));
  const station = smooth((distance - 13) / 28);
  const junction = peckham ? smooth((i - 280) / 36) : 1;
  return (
    Math.sign(bend) *
    0.5 *
    Math.tanh(Math.max(0, Math.abs(bend) - 0.001) * 69) *
    station *
    junction
  );
});
export function bank(s: number) {
  const t = wrap(s),
    i = Math.floor(t);
  return banks[i] + (banks[wrap(i + 1)] - banks[i]) * (t - i);
}
export type Pose = {
  x: number;
  z: number;
  a: number;
  y: number;
  roll?: number;
  lean?: number;
};
export function rail(s: number): Pose {
  const t = wrap(s) / length,
    p = route.getPointAt(t),
    d = route.getTangentAt(t);
  return { x: p.x, z: p.z, a: Math.atan2(d.x, -d.z), y: 0, roll: bank(s) };
}
function bendAt(s: number) {
  // Use the heading change even where banking fades out near a station.
  // Sine keeps the sign continuous across the ±π heading wrap.
  const turn = Math.sin(rail(s + 4).a - rail(s - 4).a) / 8;
  const grip = wrap(s) < length * 0.37 ? 120 : config.grip;
  // A bank supports some lateral acceleration, but overspeed still derails.
  const upright =
    Math.max(34, Math.sqrt(grip / Math.abs(turn))) *
    (1 + 0.21 * Math.abs(bank(s)));
  return { direction: Math.sign(turn), upright };
}
export function limit(s: number, lean = 0) {
  const bend = bendAt(s);
  return bend.upright * cornerFactor(lean, bend.direction);
}
export const gates = marks.map(rail);
export type Failure = "speed" | "lean" | "gap" | "early" | "slow" | "bridge";

// The second pair of rails shares progress and checkpoints with the main line.
export function expressPose(s: number, amount = 1) {
  const p = rail(s);
  const u = Math.max(0, Math.min(1, (280 - s) / 65));
  const d = 8 * amount * u * u * (3 - 2 * u);
  p.x += d * Math.cos(p.a);
  p.z += d * Math.sin(p.a);
  p.a -= Math.atan((8 * amount * 6 * u * (1 - u)) / 65);
  return p;
}
export class Race {
  readonly rock = new Rock();
  express = false;
  switching = false;
  get canSwitch() {
    return (
      peckham &&
      !this.free &&
      !this.settling &&
      !this.cool &&
      this.v > 15 &&
      this.s >= 45 &&
      this.s <= 150
    );
  }
  track(s: number) {
    return this.express ? expressPose(s) : rail(s);
  }

  p = rail(0);
  s = 0;
  v = 0;
  peakSpeed = 0;
  boosting = false;
  vy = 0;
  free = false;
  derailDelay = 0;
  settling = 0;
  offset = { x: 0, z: 0, a: 0, roll: 0 };
  get blend() {
    const t = 1 - this.settling / config.settleTime;
    return t * t * (3 - 2 * t);
  }
  constructor(private scenery?: import("./obstacles").Obstacles) {}
  collision?: import("./obstacles").Kind;
  treeImpact = 0;
  blockedDirection = 0;
  failure?: Failure;
  private failureUntil = 0;
  private fail(reason: Failure) {
    this.failure = reason;
    this.failureUntil = this.ticks + Math.round(2.25 / config.dt);
  }
  cool = 0;
  ticks = 0;
  cp = 0;
  splits: number[] = [];
  history: Pose[] = [];
  respawn() {
    this.rock.reset();
    this.boosting = false;
    this.failure = undefined;
    this.blockedDirection = 0;
    this.express = this.switching = false;
    this.s = this.cp ? marks[this.cp - 1] : 0;
    this.p = rail(this.s);
    this.free = false;
    this.settling = this.derailDelay = this.v = this.vy = this.cool = 0;
  }
  rockOnRails(steer: number) {
    this.rock.step(steer, config.dt, config.gravity);
    if (this.rock.angle) this.p.lean = this.rock.angle;
    else delete this.p.lean;
    this.p.y = this.rock.height;
  }
  step(throttle: number, steer = 0, hop = false) {
    if (this.cp === 5) return;
    const c = config,
      h = c.dt;
    this.ticks++;
    this.collision = undefined;
    if (this.ticks >= this.failureUntil) this.failure = undefined;
    this.cool = Math.max(0, this.cool - h);
    hop = hop && !this.cool && !this.rock.height;
    const onRails = !this.free && !this.settling;
    const balanced = onRails && !hop && this.rock.balanced;
    const topSpeed = balanced ? c.balanceSpeed : c.speed;
    // Preserve momentum when levelling out or bouncing off a tree.
    // Only allow power again once we're within the current speed limit.
    const overspeed = this.v < -c.reverseSpeed || this.v > topSpeed;
    if (overspeed && throttle * this.v > 0) throttle = 0;
    this.boosting = balanced && throttle > 0 && this.v >= 0;
    // Extra forward thrust fades linearly to zero at the cutoff.
    const base = this.express && !this.free ? c.expressThrust : c.thrust;
    const launch =
      !this.free && this.v >= 0 && this.v < c.launchCutoff
        ? c.launchBoost * (1 - this.v / c.launchCutoff)
        : 0;
    const thrust = base + launch + (this.boosting ? c.balanceThrust : 0);
    const drive = throttle * (throttle < 0 ? c.brake : thrust);
    const drag = this.free && !this.switching ? 0.28 : overspeed ? 0.09 : 0.034;
    this.v = Math.max(
      Math.min(-c.reverseSpeed, this.v),
      Math.min(
        Math.max(topSpeed, this.v),
        this.v +
          h *
            (drive -
              this.v * drag -
              (adventure ? 24 : 8) * slope(this.p.z) * Math.cos(this.p.a)),
      ),
    );
    if (onRails && (hop || this.v > limit(this.s, this.rock.cornerLean))) {
      // Only blame the lean if this speed would have been safe upright.
      if (!hop) this.fail(this.v > limit(this.s) ? "speed" : "lean");
      this.switching =
        hop && this.canSwitch && steer === (this.express ? -1 : 1);
      this.rock.reset();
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
      if (this.s >= 298 || this.s < 40) this.express = false;
      this.p = this.track(this.s);
      const remaining = 1 - this.blend;
      this.p.x += this.offset.x * remaining;
      this.p.z += this.offset.z * remaining;
      this.p.a += this.offset.a * remaining;
      this.p.roll = (this.p.roll ?? 0) + this.offset.roll * remaining;
      if (!this.settling) this.rockOnRails(steer);
    } else if (this.switching) {
      // Guide only the locomotive. The coupled coaches follow under physics.
      this.s += this.v * h;
      this.vy -= c.gravity * h;
      const y = Math.max(0, this.p.y + this.vy * h);
      const t = Math.min(1, (c.jump - this.vy) / (2 * c.jump));
      const u = t * t * (3 - 2 * t);
      this.p = expressPose(this.s, this.express ? 1 - u : u);
      this.p.y = y;
      if (!y) {
        this.express = !this.express;
        this.switching = this.free = false;
        this.vy = 0;
        this.offset = { x: 0, z: 0, a: 0, roll: 0 };
        this.settling = c.settleTime;
      }
    } else {
      const p = this.p;
      // Release the engine gradually from the bank during a hop or crash.
      if (p.lean)
        p.lean = Math.sign(p.lean) * Math.max(0, Math.abs(p.lean) - 1.8 * h);
      const roll = p.roll ?? 0;
      p.roll = Math.sign(roll) * Math.max(0, Math.abs(roll) - 1.55 * h);
      if (this.blockedDirection * throttle < 0) this.blockedDirection = 0;
      if (this.blockedDirection) {
        this.v = 0;
        steer = 0;
      }
      const { x, z, a } = p;
      p.a += steer * h * (p.y > 0 ? 1 : 1.95);
      // Steering alone cannot push the train inside a trunk.
      if (steer && this.scenery?.touchesTree(p)) p.a = a;
      const dx = Math.sin(p.a) * this.v * h;
      const dz = -Math.cos(p.a) * this.v * h;
      p.x += dx;
      p.z += dz;
      this.vy -= c.gravity * h;
      p.y = Math.max(0, p.y + this.vy * h);
      const hit = this.scenery?.hit(p, this.v);
      this.collision = hit?.kind;
      if (hit?.kind === "tree") {
        // Find the last clear point before contact, even at full speed.
        let clear = 0,
          blocked = 1;
        for (let i = 0; i < 8; i++) {
          const t = (clear + blocked) / 2;
          p.x = x + dx * t;
          p.z = z + dz * t;
          if (this.scenery!.touchesTree(p)) blocked = t;
          else clear = t;
        }
        this.treeImpact = this.v;
        const speed = Math.min(
          c.maxRebound,
          Math.abs(this.v) * treeRebound(hit.w),
        );
        if (!speed) this.blockedDirection = Math.sign(this.v);
        this.v = speed ? -Math.sign(this.v) * speed : 0;
        // Only the unused part of this tick travels at the new speed.
        const reflected = clear + ((1 - clear) * this.v) / this.treeImpact;
        p.x = x + dx * reflected;
        p.z = z + dz * reflected;
        if (this.scenery!.touchesTree(p)) {
          // A second trunk is immediately behind us. Stay at the clear point.
          p.x = x + dx * clear;
          p.z = z + dz * clear;
        }
      } else if (this.collision)
        this.v *= this.collision === "house" ? 0.72 : 0.97;
      // Give an overspeed derailment time to leave the bend.
      this.derailDelay = Math.max(0, this.derailDelay - h);
      if (
        !this.blockedDirection &&
        this.collision !== "tree" &&
        !p.y &&
        !this.derailDelay
      ) {
        let best = c.capture,
          nearest = -1,
          onExpress = false;
        for (let i = 0; i < samples.length; i++) {
          const r = samples[i],
            dist = Math.hypot(r.x - p.x, r.z - p.z);
          if (dist < best) {
            best = dist;
            nearest = i;
          }
        }
        if (peckham)
          for (let i = 40; i < 280; i++) {
            const r = expressSamples[i],
              dist = Math.hypot(r.x - p.x, r.z - p.z);
            if (dist < best) {
              best = dist;
              nearest = i;
              onExpress = true;
            }
          }
        if (nearest >= 0) {
          const track = onExpress ? expressPose(nearest) : rail(nearest);
          // Crossing the rails catches from either side. Parallel approaches get a wider assist.
          if (best <= 2.5 || Math.cos(track.a - p.a) >= 0.2) {
            this.express = onExpress;
            this.s = nearest;
            this.free = false;
            // Keep the current pose, then ease the residual distance and shortest yaw onto the moving rail.
            this.settling = c.settleTime;
            const angle = p.a - track.a;
            this.offset = {
              x: p.x - track.x,
              z: p.z - track.z,
              a: Math.atan2(Math.sin(angle), Math.cos(angle)),
              roll: (p.roll ?? 0) - (track.roll ?? 0),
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
      this.p.y <= 0
    ) {
      const offSide = Math.abs(this.p.x - rail(-this.p.z).x) > 4;
      if (offSide || (-this.p.z >= gap && -this.p.z < gap + 16)) {
        // A hop still cooling down means we landed short of the far rail.
        const reason = offSide
          ? "bridge"
          : !this.cool
            ? "gap"
            : this.v < 24
              ? "slow"
              : "early";
        this.respawn();
        this.fail(reason);
      }
    }
    if (!this.rock.balanced) this.boosting = false;
    this.peakSpeed = Math.max(this.peakSpeed, Math.abs(this.v));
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

const expressSamples = peckham
  ? Array.from({ length: 280 }, (_, i) => expressPose(i))
  : [];
const bends = samples.map((_, i) => bendAt(i));
export function approach(s: number, v: number, lean = 0) {
  let margin = Infinity;
  let nextTurn = 0;
  let hazard = 0;
  let target = Infinity;
  // Check each bend independently. Holding a lean through an S-bend
  // helps on the first half and hurts on the second.
  for (let d = 0; v > 0 && d <= v * 3; d++) {
    const bend = bends[wrap(Math.floor(s) + d)];
    const safe = bend.upright * cornerFactor(lean, bend.direction);
    // Keep the cue on the first tight turn through its apex, even if
    // braking distance already makes a later turn the greater hazard.
    if (!nextTurn && d <= v * 2 && bend.upright < Math.max(45, v * 1.25))
      nextTurn = bend.direction;
    if (v <= safe) continue;
    const braking = (v * v - safe * safe) / (2 * config.brake);
    const time = (d - braking) / v;
    if (time < margin && time < 2) {
      margin = time;
      hazard = bend.direction;
      target = safe;
    }
  }
  const level =
    margin < 0.55
      ? "urgent"
      : margin < 1.15
        ? "danger"
        : margin < 2
          ? "caution"
          : "";
  return { level, direction: nextTurn || hazard, target };
}
