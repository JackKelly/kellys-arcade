import { expect, it } from "vitest";
import { Race, rail, samples, limit, approach } from "./race";
import { edge, maxLean, cornerFactor } from "./rock";

function drive(r: Race, frames: number, direction: number) {
  for (let i = 0; i < frames; i++) r.step(r.v < 22 ? 1 : 0, direction);
}

it.each([-1, 1])("tilts gently with a single held direction %i", (side) => {
  const r = new Race();
  for (let i = 0; i < 300; i++) {
    r.step(0, side);
    expect((r.p.lean ?? 0) * side).toBeGreaterThan(0);
    expect(Math.abs(r.rock.angle)).toBeLessThan(edge);
    expect(cornerFactor(r.rock.cornerLean, side)).toBeGreaterThan(1);
    expect(r.p.y).toBe(0);
    expect(r.rock.balanced).toBe(false);
  }
  expect(r.boosting).toBe(false);
  drive(r, 300, 0);
  expect(r.rock.angle).toBe(0);
});

it("builds swing at one second per side, jumps, then lands on the line", () => {
  const r = new Race();
  const peaks = [];
  let apex = 0;
  for (let i = 0; i < 330; i++) {
    drive(r, 1, i >= 290 ? 0 : Math.floor(i / 60) % 2 === 0 ? 1 : -1);
    expect(r.free).toBe(false);
    expect(Math.abs(r.rock.angle)).toBeLessThanOrEqual(maxLean);
    if (i % 60 === 59) peaks.push(Math.abs(r.rock.angle));
    if (r.p.y > 0) {
      expect(r.rock.balanced).toBe(false);
      expect(r.boosting).toBe(false);
      expect(r.p.x).toBeCloseTo(rail(r.s).x);
      apex = Math.max(apex, r.p.y);
    }
  }
  expect(peaks[1]).toBeGreaterThan(peaks[0]);
  expect(peaks[2]).toBeGreaterThan(peaks[1]);
  expect(peaks[3]).toBeGreaterThan(peaks[2]);
  expect(apex).toBeGreaterThan(1);
  expect(r.p.y).toBe(0);
  expect(r.history.some((p) => p.y > 0)).toBe(true);
  expect(r.history.some((p) => Math.abs(p.lean ?? 0) > edge)).toBe(true);
});

it("ignores rapid alternating inputs and automatic track banking for boost", () => {
  const r = new Race();
  r.s = samples.findIndex((p) => Math.abs(p.roll ?? 0) > edge);
  r.p = rail(r.s);
  for (let i = 0; i < 400; i++) {
    drive(r, 1, Math.floor(i / 10) % 2 ? 1 : -1);
    expect(r.p.y).toBe(0);
    expect(r.rock.balanced).toBe(false);
  }
  expect(r.boosting).toBe(false);
});

function balance(r: Race, side: number) {
  for (let i = 0; i < 240; i++) r.rockOnRails(i < 60 ? -side : side);
}

it("allows stationary practice without driving or starting the timer", () => {
  const r = new Race();
  balance(r, 1);
  expect(r.rock.balanced).toBe(true);
  expect(r.boosting).toBe(false);
  expect(r.v).toBe(0);
  expect(r.ticks).toBe(0);
});

it.each([-1, 1])("gains speed on side %i while accelerating", (side) => {
  const r = new Race(),
    upright = new Race();
  for (let i = 0; i < 180; i++) {
    r.step(1, i < 60 ? -side : side);
    upright.step(1);
  }
  expect(r.boosting).toBe(true);
  expect(r.v - upright.v).toBeGreaterThan(8);
  expect(r.s).toBeGreaterThan(upright.s);
  r.step(1, side, true);
  expect(r.free).toBe(true);
  expect(r.boosting).toBe(false);
});

it("reaches 360 km/h and keeps momentum when levelling out", () => {
  const r = new Race();
  for (let i = 0; i < 300; i++) r.step(1, i < 60 ? -1 : 1);
  expect(r.v * 3.6).toBeCloseTo(360);
  for (let i = 0; i < 30; i++) r.step(1);
  expect(r.boosting).toBe(false);
  expect(r.v * 3.6).toBeLessThan(360);
  expect(r.v * 3.6).toBeGreaterThan(300);
  r.respawn();
  expect(r.peakSpeed * 3.6).toBeCloseTo(360);
  expect(r.boosting).toBe(false);
  expect(new Race().peakSpeed).toBe(0);
});

it.each([
  [0, 25],
  [-1, 25],
  [-1, -6],
  [1, -6],
])(
  "keeps throttle %i unchanged at %i m/s when coasting, braking or reversing",
  (gas, speed) => {
    const r = new Race(),
      flat = new Race();
    balance(r, 1);
    r.v = flat.v = speed;
    r.step(gas, 1);
    flat.step(gas);
    expect(r.v).toBe(flat.v);
    expect(r.boosting).toBe(false);
  },
);

it("can finish a lap on two wheels by managing the throttle", () => {
  const r = new Race();
  for (let i = 0; i < 4000 && r.cp < 5; i++) {
    // Even an outward lean on the tightest bend allows 22 m/s.
    r.step(r.v < 21 ? 1 : -1, i < 60 ? 1 : -1);
    expect(r.free).toBe(false);
  }
  expect(r.cp).toBe(5);
  expect(r.rock.balanced).toBe(true);
});

// The right turn at Timber Mill and the following left-hand bend.
it.each([
  [470, 1],
  [605, -1],
])("rewards leaning into the bend at %i m", (bend, inside) => {
  function run(speed: number, side: number) {
    const r = new Race();
    balance(r, side);
    r.s = bend - 25;
    r.p = rail(r.s);
    r.v = speed;
    const hint = approach(r.s, speed, r.rock.cornerLean);
    expect(hint.direction).toBe(inside);
    for (let i = 0; i < 200 && !r.free && r.s < bend + 25; i++)
      r.step(r.v < speed ? 1 : 0, side);
    if (!r.free) expect(r.s).toBeGreaterThanOrEqual(bend + 25);
    return { level: hint.level, failure: r.failure };
  }
  const fast = limit(bend) * 1.08;
  expect(run(fast, 0).failure).toBe("speed");
  expect(run(fast, inside)).toEqual({ level: "", failure: undefined });
  expect(run(31, 0)).toEqual({ level: "", failure: undefined });
  expect(run(31, -inside)).toEqual({ level: "urgent", failure: "lean" });
  expect(run(limit(bend) * 1.24, inside).failure).toBe("speed");
});

it("changes the advice before the second half of an S-bend", () => {
  const right = maxLean;
  expect(limit(470, right)).toBeCloseTo(limit(470) * 1.2);
  expect(limit(605, right)).toBeCloseTo(limit(605) * 0.65);
  expect(approach(470, 31, right).direction).toBe(1);
  expect(approach(490, 31, right)).toMatchObject({
    direction: -1,
    level: "caution",
  });
  expect(approach(524, 31, -right).level).toBe("");
  expect(cornerFactor(right, 0)).toBe(1);
});

it("can follow the meter through both halves of the Timber Mill S-bend", () => {
  const train = new Race();
  balance(train, 1);
  train.s = 441;
  train.p = rail(train.s);
  train.v = 39;
  const cues: number[] = [];
  for (let i = 0; i < 350 && train.s < 630; i++) {
    const { direction } = approach(train.s, train.v, train.rock.cornerLean);
    if (cues.at(-1) !== direction) cues.push(direction);
    train.step(train.v < 39 ? 1 : 0, direction);
    expect(train.free).toBe(false);
  }
  expect(cues).toEqual([1, -1]);
  expect(train.s).toBeGreaterThanOrEqual(630);
});
