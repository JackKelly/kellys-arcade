import { it, expect, vi } from "vitest";
vi.hoisted(() => vi.stubGlobal("location", { search: "?course=peckham" }));
import { Race, length, config } from "./race";
import { recordKey, medals } from "./course";
it("completes the Peckham circuit on rails with separate records", () => {
  const race = new Race();
  for (let i = 0; i < 5000 && race.cp < 5; i++) race.step(race.v < 33 ? 1 : -1);
  expect(race.cp).toBe(5);
  expect(race.ticks / 60).toBeLessThan(medals[2]);
  expect(recordKey).toBe("peckham1");
  expect(length).toBeGreaterThan(1500);
});
it("hops right onto the express, gains speed and rejoins before gate one", () => {
  const r = new Race(),
    normal = new Race();
  while (r.s < 65) {
    r.step(1);
    normal.step(1);
  }
  r.step(1, 1, true);
  normal.step(1);
  expect(r.switching).toBe(true);
  for (let i = 0; i < 100; i++) {
    r.step(1);
    normal.step(1);
  }
  expect(r.express).toBe(true);
  expect(r.v).toBeGreaterThan(normal.v);
  for (let i = 0; i < 350 && r.cp === 0; i++) r.step(1);
  expect(r.free).toBe(false);
  expect(r.express).toBe(false);
  expect(r.cp).toBe(1);
});
it.each([
  [0, 44],
  [36, 36],
  [72, 28],
  [150, 28],
])("tapers express thrust at %i km/h to %i m/s²", (kmh, expected) => {
  const powered = new Race(),
    coasting = new Race();
  for (const train of [powered, coasting]) {
    train.express = true;
    train.s = 65;
    train.p = train.track(train.s);
    train.v = kmh / 3.6;
    train.step(train === powered ? 1 : 0);
  }
  // Both trains experience the same hill and drag.
  expect((powered.v - coasting.v) / config.dt).toBeCloseTo(expected, 8);
});
