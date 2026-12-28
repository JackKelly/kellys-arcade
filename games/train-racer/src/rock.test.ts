import { expect, it } from "vitest";
import { Race, rail, samples } from "./race";
import { edge, maxLean } from "./rock";

function drive(r: Race, frames: number, direction: number) {
  for (let i = 0; i < frames; i++) r.step(r.v < 22 ? 1 : 0, direction);
}

it.each([-1, 1])("tilts gently with a single held direction %i", (side) => {
  const r = new Race();
  for (let i = 0; i < 300; i++) {
    r.step(0, side);
    expect((r.p.lean ?? 0) * side).toBeGreaterThan(0);
    expect(Math.abs(r.rock.angle)).toBeLessThan(edge);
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
    const gas = normal.v < 30 ? 1 : 0;
    normal.step(gas);
    stunt.step(gas, i < 60 ? 1 : -1);
  }
  expect(stunt.cp).toBe(5);
  expect(stunt.splits).toEqual(normal.splits);
  expect(stunt.rock.points).toBeGreaterThan(3000);
});
