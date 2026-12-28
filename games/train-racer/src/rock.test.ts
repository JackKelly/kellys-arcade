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
  }
  expect(r.rock.points).toBe(0);
  drive(r, 300, 0);
  expect(r.rock.angle).toBe(0);
});

it("builds swing at one second per side, jumps, then lands on the line", () => {
  const r = new Race();
  const peaks = [];
  let apex = 0;
  for (let i = 0; i < 330; i++) {
    const points = r.rock.points;
    drive(r, 1, i >= 290 ? 0 : Math.floor(i / 60) % 2 === 0 ? 1 : -1);
    expect(r.free).toBe(false);
    expect(Math.abs(r.rock.angle)).toBeLessThanOrEqual(maxLean);
    if (i % 60 === 59) peaks.push(Math.abs(r.rock.angle));
    if (r.p.y > 0) {
      expect(r.rock.points).toBe(points);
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

it("ignores rapid alternating inputs and automatic track banking for scoring", () => {
  const r = new Race();
  r.s = samples.findIndex((p) => Math.abs(p.roll ?? 0) > edge);
  r.p = rail(r.s);
  for (let i = 0; i < 400; i++) {
    drive(r, 1, Math.floor(i / 10) % 2 ? 1 : -1);
    expect(r.p.y).toBe(0);
  }
  expect(r.rock.points).toBe(0);
});

it("holds a two-wheel balance for 100 points per moving second", () => {
  const r = new Race();
  drive(r, 60, -1);
  drive(r, 120, 1);
  expect(r.rock.scoring).toBe(true);
  const score = r.rock.points;
  drive(r, 180, 1);
  expect(r.rock.points).toBe(score + 300);
  r.step(1, 1, true);
  expect(r.free).toBe(true);
  expect(r.rock.scoring).toBe(false);
  drive(r, 20, 1);
  expect(r.rock.points).toBe(score + 300);
  r.respawn();
  expect(r.rock.angle).toBe(0);
  expect(r.rock.points).toBe(score + 300);
  expect(new Race().rock.points).toBe(0);
});

it("allows stationary practice without points or starting the timer", () => {
  const r = new Race();
  for (let i = 0; i < 240; i++) r.rockOnRails(i < 60 ? -1 : 1);
  expect(r.rock.angle).toBeGreaterThan(edge);
  expect(r.rock.points).toBe(0);
  expect(r.ticks).toBe(0);
});

it("can finish an entire lap balanced without changing the lap time", () => {
  const stunt = new Race(),
    normal = new Race();
  for (let i = 0; i < 4000 && stunt.cp < 5; i++) {
    // Even an outward lean on the tightest bend allows 22 m/s.
    const gas = normal.v < 21 ? 1 : -1;
    normal.step(gas);
    stunt.step(gas, i < 60 ? 1 : -1);
  }
  expect(stunt.cp).toBe(5);
  expect(stunt.splits).toEqual(normal.splits);
  expect(stunt.rock.points).toBeGreaterThan(3000);
});

// The right turn at Timber Mill and the following left-hand bend.
it.each([
  [470, 1],
  [605, -1],
])("rewards leaning into the bend at %i m", (bend, inside) => {
  function run(speed: number, side: number) {
    const r = new Race();
    for (let i = 0; i < 240; i++) r.rockOnRails(i < 60 ? -side : side);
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
  for (let i = 0; i < 240; i++) train.rockOnRails(i < 60 ? -1 : 1);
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
