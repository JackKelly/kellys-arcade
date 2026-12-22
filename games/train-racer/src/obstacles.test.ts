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
it("holds at the trunk without repeating the crash or resetting progress", () => {
  const { race, scenery } = offroad();
  scenery.add("tree", -24, 496, 0.4, 0.4, 10);
  race.cp = 2;
  race.step(1);
  expect(race.collision).toBe("tree");
  expect(race.p.z).toBeCloseTo(499.5, 2);
  expect(scenery.touchesTree(race.p)).toBe(false);
  const stopped = { ...race.p };
  for (let i = 0; i < 180; i++) {
    race.step(i < 90 ? 0 : 1, 1, true);
    expect(race.collision).toBeUndefined();
  }
  expect(race.v).toBe(0);
  expect(race.p).toEqual(stopped);
  expect(race.cp).toBe(2);
  expect(race.free).toBe(true);
  expect(race.ticks).toBe(181);
  expect(race.history.at(-1)).toEqual(stopped);
});
it("can reverse, steer around the tree and rejoin the rails", () => {
  const { race, scenery } = offroad();
  race.p = { x: -14, z: 0, a: 0, y: 0 };
  scenery.add("tree", -14, -4, 0.4, 0.4, 10);
  race.cp = 2;
  race.step(1);
  expect(race.blockedDirection).toBe(1);
  for (let i = 0; i < 36; i++) race.step(-1);
  expect(race.p.z).toBeGreaterThan(3);
  expect(race.v).toBeLessThan(0);
  while (race.v < 0 && race.ticks < 100) race.step(1);
  for (let i = 0; i < 150 && race.free; i++) race.step(1, i < 39 ? 1 : 0);
  expect(race.blockedDirection).toBe(0);
  expect(race.free).toBe(false);
  expect(race.cp).toBe(2);
});
it("can pull forward after reversing into a tree", () => {
  const { race, scenery } = offroad();
  race.v = -12;
  scenery.add("tree", -24, 503.6, 0.4, 0.4, 10);
  race.step(-1);
  expect(race.blockedDirection).toBe(-1);
  race.step(-1);
  expect(race.v).toBe(0);
  race.step(1);
  expect(race.v).toBeGreaterThan(0);
  expect(race.blockedDirection).toBe(0);
});
it("settles to the ground after an airborne tree hit and allows manual recovery", () => {
  const { race, scenery } = offroad();
  race.p.y = 2;
  scenery.add("tree", -24, 496, 0.4, 0.4, 10);
  race.step(1);
  for (let i = 0; i < 90; i++) race.step(0);
  expect(race.p.y).toBe(0);
  expect(race.blockedDirection).toBe(1);
  race.respawn();
  expect(race.blockedDirection).toBe(0);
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
