import { it, expect } from "vitest";
import { Race, warning, rail, limit, samples } from "./race";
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
  r.respawn();
  expect(r.free).toBe(false);
});
it("recaptures straight hops", () => {
  const r = new Race();
  r.step(1, 0, true);
  expect(r.free).toBe(true);
  for (let i = 0; i < 66; i++) r.step(1);
  expect(r.free).toBe(false);
});
it("warns in order before the first derailment", () => {
  const r = new Race(),
    stages = new Set<string>();
  while (!r.free && r.ticks < 2000) {
    stages.add(warning(r.s, r.v));
    r.step(1);
  }
  expect([...stages]).toEqual(["", "caution", "danger", "urgent"]);
  expect(warning(r.s, 32)).toBe("");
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
