import { expect, it } from "vitest";
import { Obstacles } from "./obstacles";
import { Race, gates, config } from "./race";
function offroad() {
  const scenery = new Obstacles(),
    race = new Race(scenery);
  race.free = true;
  race.p = { x: -24, z: 500, a: 0, y: 0 };
  race.v = 80;
  return { race, scenery };
}
it.each([5, 100, 300])(
  "returns 100%% of the impact speed at %i km/h",
  (kmh) => {
    const { race, scenery } = offroad();
    const control = offroad().race;
    race.v = control.v = kmh / 3.6;
    race.cp = 2;
    scenery.add("tree", -24, 496.49, 0.4, 0.4, 10);
    // Both trains experience the same throttle and drag up to impact.
    control.step(1);
    race.step(1);
    expect(race.collision).toBe("tree");
    expect(race.v).toBe(-control.v);
    expect(race.p.a).toBe(0);
    expect(scenery.touchesTree(race.p)).toBe(false);
    expect(race.p.z).toBeGreaterThan(500);
    const after = race.p.z;
    race.step(0);
    expect(race.collision).toBeUndefined();
    expect(race.p.z).toBeGreaterThan(after);
    expect(race.v).toBeCloseTo(-control.v * (1 - 0.28 * config.dt), 10);
    expect(race.cp).toBe(2);
    expect(race.free).toBe(true);
  },
);
it("can rebound onto the track and drive forward again", () => {
  const { race, scenery } = offroad();
  race.p = { x: -14, z: 0, a: -Math.PI / 2, y: 0 };
  scenery.add("tree", -18, 0, 0.4, 0.4, 10);
  race.cp = 2;
  race.step(1);
  expect(race.collision).toBe("tree");
  expect(race.v).toBeLessThan(-config.reverseSpeed);
  for (let i = 0; i < 30 && race.free; i++) race.step(1);
  expect(race.free).toBe(false);
  expect(race.cp).toBe(2);
  for (let i = 0; i < 240 && race.v < 0; i++) race.step(1);
  expect(race.v).toBeGreaterThan(0);
});
it("keeps normal reversing capped and bounces forward on a rear hit", () => {
  const { race, scenery } = offroad();
  race.v = -config.reverseSpeed;
  scenery.add("tree", -24, 503.6, 0.4, 0.4, 10);
  race.step(-1);
  expect(race.collision).toBe("tree");
  expect(race.v).toBe(config.reverseSpeed);
  race.step(0);
  expect(race.collision).toBeUndefined();
  expect(race.v).toBeGreaterThan(0);
});
it("can bounce between two trees without clipping the reverse rebound", () => {
  const { race, scenery } = offroad();
  scenery.add("tree", -24, 496, 0.4, 0.4, 10);
  scenery.add("tree", -24, 507, 0.4, 0.4, 10);
  race.step(0);
  const first = race.v;
  race.step(-1);
  expect(race.v).toBeGreaterThan(first);
  expect(race.v).toBeLessThan(-70);
  for (let i = 0; i < 4 && race.v < 0; i++) race.step(0);
  expect(race.collision).toBe("tree");
  expect(race.v).toBeGreaterThan(70);
});
it("continues its hop during a bounce and allows manual recovery", () => {
  const { race, scenery } = offroad();
  race.p.y = 2;
  race.vy = 3;
  scenery.add("tree", -24, 496, 0.4, 0.4, 10);
  race.step(1);
  expect(race.vy).toBe(3 - config.gravity * config.dt);
  expect(race.v).toBeLessThan(0);
  for (let i = 0; i < 90; i++) race.step(0);
  expect(race.p.y).toBe(0);
  race.respawn();
  expect(race.v).toBe(0);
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

it.each([
  [0.08, 1.4],
  [0.24, 1.2],
  [0.4, 1],
  [0.8, 0.5],
  [1.2, 0],
])("scales a trunk of radius %f to %f times impact speed", (radius, factor) => {
  const { race, scenery } = offroad();
  race.v = 35;
  scenery.add("tree", -24, 500 - 3.2 - radius, radius, radius, 10);
  race.step(0);
  expect(race.collision).toBe("tree");
  expect(race.v).toBeCloseTo(-race.treeImpact * factor);
  expect(scenery.touchesTree(race.p)).toBe(false);
});
it.each([1, -1])(
  "stops at a thick trunk and releases when driving away (direction %i)",
  (direction) => {
    const { race, scenery } = offroad();
    race.cp = 2;
    race.v = direction * 12;
    scenery.add("tree", -24, 500 - 4.4 * direction, 1.2, 1.2, 15);
    race.step(direction);
    expect(race.collision).toBe("tree");
    expect(race.v).toBe(0);
    const stop = { ...race.p };
    for (let i = 0; i < 90; i++) race.step(direction, 1);
    expect(race.collision).toBeUndefined();
    expect(race.p).toEqual(stop);
    expect(race.cp).toBe(2);
    expect(race.free).toBe(true);
    race.step(-direction);
    expect(race.v * direction).toBeLessThan(0);
    expect(race.blockedDirection).toBe(0);
  },
);
it("chains sapling boosts in both directions up to the rebound cap", () => {
  const { race, scenery } = offroad();
  race.v = 20;
  for (const z of [496, 506]) scenery.add("tree", -24, z, 0.08, 0.08, 6);
  const speeds: number[] = [];
  for (let i = 0; i < 100 && speeds.length < 10; i++) {
    race.step(0);
    if (race.collision === "tree") speeds.push(race.v);
    expect(scenery.touchesTree(race.p)).toBe(false);
    expect(Math.abs(race.v)).toBeLessThanOrEqual(config.maxRebound);
  }
  expect(speeds).toHaveLength(10);
  expect(speeds[0]).toBeLessThan(-20);
  expect(speeds[1]).toBeGreaterThan(-speeds[0]);
  expect(speeds.at(-2)).toBe(-config.maxRebound);
  expect(speeds.at(-1)).toBe(config.maxRebound);
  race.step(1);
  expect(race.v).toBeGreaterThan(config.speed);
  expect(race.v).toBeLessThan(config.maxRebound);
});
