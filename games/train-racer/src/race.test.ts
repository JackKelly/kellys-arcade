import { it, expect } from "vitest";
import { config, Race, approach, rail, limit, samples } from "./race";
it("can finish under control", () => {
  const r = new Race();
  while (r.ticks < 3000 && r.cp < 5) {
    r.step(r.v < 33 ? 1 : 0);
    expect(r.free).toBe(false);
  }
  expect(r.cp).toBe(5);
});
it("derails at full power", () => {
  const r = new Race();
  while (!r.free && r.ticks < 2000) r.step(1);
  expect(r.free).toBe(true);
  expect(r.failure).toBe("speed");
  r.respawn();
  expect(r.free).toBe(false);
});
it("recaptures straight hops", () => {
  const r = new Race();
  r.step(1, 0, true);
  expect(r.failure).toBeUndefined();
  expect(r.free).toBe(true);
  for (let i = 0; i < 66; i++) r.step(1);
  expect(r.free).toBe(false);
});
it("warns in order before the first derailment", () => {
  const r = new Race(),
    stages = new Set<string>();
  while (!r.free && r.ticks < 2000) {
    stages.add(approach(r.s, r.v).level);
    r.step(1);
  }
  expect([...stages]).toEqual(["", "caution", "danger", "urgent"]);
  expect(approach(r.s, 32).level).toBe("");
});
it.each([
  [5, 70],
  [1, 100],
  [0, 180],
])("captures at offset %i and angle %i", (x, angle) => {
  const r = new Race();
  r.free = true;
  r.p.x = x;
  r.p.a += (angle * Math.PI) / 180;
  r.step(0);
  expect(r.free).toBe(false);
});
it("stays attached when rejoining a tight corner at speed", () => {
  const r = new Race();
  r.p = rail(samples.findIndex((_, i) => limit(i) <= 34));
  r.free = true;
  r.v = 50;
  for (let i = 0; i < 10; i++) {
    r.step(1);
    expect(r.free).toBe(false);
  }
});
it.each([
  [0, 1],
  [-1, 0],
  [1, 0],
])(
  "keeps crash recovery independent of throttle %i and steering %i",
  (gas, turn) => {
    const r = new Race();
    while (!r.free && r.ticks < 2000) r.step(1);
    for (let i = 0; i < 60; i++) {
      r.step(gas, turn);
      expect(r.free).toBe(true);
    }
  },
);
it("eases onto the track without a lateral or angular snap", () => {
  const r = new Race();
  r.free = true;
  r.p.x = 5;
  r.p.a += 1;
  r.step(0);
  expect(r.p.x).toBe(5);
  for (let i = 0; i < 40; i++) {
    const { x, a } = r.p;
    r.step(0);
    expect(Math.abs(x - r.p.x)).toBeLessThan(0.25);
    expect(Math.abs(a - r.p.a)).toBeLessThan(0.06);
  }
  expect(r.p).toEqual(rail(r.s));
});
it("reaches 300 km/h and leaves enough room to brake on red", () => {
  const r = new Race();
  while (r.ticks < 600 && approach(r.s, r.v).level !== "danger") r.step(1);
  expect(r.v * 3.6).toBeCloseTo(300);
  expect(approach(r.s, r.v).level).toBe("danger");
  while (r.s < 490 && r.ticks < 1200) r.step(r.v > 33 ? -1 : 0);
  expect(r.s).toBeGreaterThanOrEqual(490);
  expect(r.free).toBe(false);
});
it("coasts faster downhill than uphill and eases out of a bank on a hop", () => {
  const up = new Race(),
    down = new Race();
  up.p = rail(86);
  down.p = { ...up.p, a: up.p.a + Math.PI };
  up.v = down.v = 24;
  up.step(0);
  down.step(0);
  expect(up.v).toBeLessThan(24);
  expect(down.v).toBeGreaterThan(24);
  const racer = new Race();
  racer.s = samples.findIndex((p) => (p.roll ?? 0) < -0.4);
  racer.p = rail(racer.s);
  racer.v = 25;
  const before = racer.p.roll!;
  racer.step(1, 0, true);
  expect(racer.p.roll).toBeGreaterThan(before);
  expect(racer.p.roll).toBeLessThan(0);
  for (let i = 0; i < 24; i++) racer.step(1);
  expect(Math.abs(racer.p.roll!)).toBe(0);
});

it.each([
  [0, 32],
  [18, 28],
  [36, 24],
  [54, 20],
  [72, 16],
  [150, 16],
])("tapers on-rail thrust at %f km/h to %i m/s²", (kmh, expected) => {
  const r = new Race();
  const v = kmh / 3.6;
  r.v = v;
  r.step(1);
  expect((r.v - v) / config.dt).toBeCloseTo(expected - 0.034 * v, 8);
});

it("keeps off-road power, braking, coasting and reversing unchanged", () => {
  const r = new Race();
  r.free = true;
  r.p.x = -100;
  r.step(1);
  expect(r.v).toBeCloseTo(config.thrust * config.dt);
  const railStart = new Race();
  railStart.step(0);
  expect(railStart.v).toBe(0);
  railStart.step(-1);
  expect(railStart.v).toBeCloseTo(-config.brake * config.dt);
  const before = railStart.v;
  railStart.step(1);
  expect(railStart.v).toBeCloseTo(
    before + (config.thrust - before * 0.034) * config.dt,
  );
});
