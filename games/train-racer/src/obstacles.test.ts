import { expect, it } from "vitest";
import { Obstacles } from "./obstacles";
import { Race, gates } from "./race";
function offroad() {
  const scenery = new Obstacles(),
    race = new Race(scenery);
  race.free = true;
  race.p = { x: -24, z: 500, a: 0, y: 0 };
  race.v = 80;
  return { race, scenery };
}
it("stops against a tree at speed and restores the last station", () => {
  const { race, scenery } = offroad();
  scenery.add("tree", -24, 496, 0.4, 0.4, 10);
  race.cp = 2;
  race.step(1);
  expect(race.v).toBe(0);
  for (let i = 0; i < 66; i++) race.step(1);
  expect(race.p).toEqual(gates[1]);
  expect(race.cp).toBe(2);
  expect(race.free).toBe(false);
});
it("topples a house once per race and keeps moving", () => {
  const { race, scenery } = offroad();
  let hits = 0;
  scenery.add("house", -24, 493, 5, 5, 8, () => hits++);
  race.step(1);
  expect(race.v).toBeGreaterThan(45);
  expect(race.v).toBeLessThan(60);
  race.step(1);
  expect(hits).toBe(1);
  scenery.reset();
  race.step(1);
  expect(hits).toBe(2);
});
it("clears low posts in midair", () => {
  const { race, scenery } = offroad();
  scenery.add("post", -24, 497, 0.1, 0.1, 1);
  race.p.y = 2;
  race.step(1);
  expect(race.collision).toBeUndefined();
});
it("ignores an out-of-order station", () => {
  const { race } = offroad();
  race.p = { ...gates[2], y: 1 };
  race.step(1);
  expect(race.cp).toBe(0);
});
