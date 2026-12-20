import { Vec3 } from "cannon-es";
import { it, expect } from "vitest";
import { Race } from "./race";
import { Wagons, centre } from "./wagons";
it("folds and rolls during the first full power derailment", () => {
  const r = new Race();
  while (!r.free && r.ticks < 2000) r.step(1);
  const w = new Wagons(r, true);
  let fold = 1,
    roll = 1;
  for (let i = 0; i < 180 && r.free; i++) {
    w.step(r);
    const [a, b] = w.coaches;
    const forward = a.vectorToWorldFrame(new Vec3(0, 0, 1));
    fold = Math.min(fold, forward.dot(b.vectorToWorldFrame(new Vec3(0, 0, 1))));
    for (const c of w.coaches) {
      roll = Math.min(
        roll,
        1 - 2 * (c.quaternion.x ** 2 + c.quaternion.z ** 2),
      );
      expect(c.position.distanceTo(w.loco.position)).toBeLessThan(16);
      expect(c.position.y).toBeGreaterThan(1);
    }
    r.step(1);
  }
  expect(roll).toBeLessThan(0);
  expect(fold).toBeLessThan(0.5);
});
it("keeps the coaches upright during a straight hop", () => {
  const r = new Race();
  r.v = 28;
  r.step(1, 0, true);
  const w = new Wagons(r, false);
  for (let i = 0; i < 80 && r.free; i++) {
    w.step(r);
    for (const c of w.coaches)
      expect(c.vectorToWorldFrame(new Vec3(0, 1, 0)).y).toBeGreaterThan(0.9);
    r.step(1);
  }
  expect(r.free).toBe(false);
});
it.each([true, false])(
  "transmits lift from front to rear without launching the coaches (crash=%s)",
  (crash) => {
    const r = new Race();
    if (crash) {
      while (!r.free && r.ticks < 2000) r.step(1);
    } else {
      r.v = 28;
      r.step(1, 0, true);
    }
    const w = new Wagons(r, crash);
    for (const coach of w.coaches) {
      expect(coach.velocity.y).toBe(0);
      expect(coach.angularVelocity.length()).toBe(0);
    }
    for (let i = 0; i < 7; i++) {
      if (i) r.step(1);
      w.step(r);
    }
    const [front, rear] = w.coaches.map((c) => c.position.y - centre);
    expect(r.p.y).toBeGreaterThan(front);
    expect(front).toBeGreaterThan(rear);
  },
);
