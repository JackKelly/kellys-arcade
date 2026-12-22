import { it, expect } from "vitest";
import { Run, mph } from "./drive";
function wait(r, t) {
  for (let i = 0; i < t * 60; i++) r.step(1 / 60);
}
function call(r) {
  r.set(-2);
  r.door();
  expect(r.doors).toBe("boarding");
  r.set(4);
  wait(r, 26);
  expect(r.v).toBe(0);
  r.door();
  wait(r, 4);
}
it("carries passengers across both legs, with the door interlock and a controlled stop", () => {
  const r = new Run();
  r.set(4);
  wait(r, 1);
  expect(r.s).toBe(0);
  call(r);
  for (let stop of [1, 2]) {
    expect(r.stop).toBe(stop);
    for (let i = 0; i < 3600 && !r.done; i++) {
      const w = r.warning;
      const v = Math.min(
        (r.limit - 1) * mph,
        w
          ? Math.sqrt(((w[1] - 1) * mph) ** 2 + Math.max(0, w[0] - r.s - 35))
          : 100,
        Math.sqrt(Math.max(0, r.left - 1) * 0.94),
      );
      r.set(r.v > v + 0.06 ? -2 : r.v < v - 0.18 ? 2 : 0);
      wait(r, 0.25);
      if (!r.v && r.docked) break;
    }
    expect(r.docked).toBe(true);
    call(r);
  }
  expect(r.done).toBe("Service complete");
});
it("ends a missed call and prevents moving door release", () => {
  const r = new Run();
  call(r);
  r.set(4);
  wait(r, 10);
  r.door();
  expect(r.doors).toBe("closed");
  wait(r, 120);
  expect(r.done).toBe("Missed Denmark Hill");
});

import { passengerOffset } from "./boarding";
it("keeps every passenger behind the line until boarding and off the rails throughout", () => {
  for (const slot of [0, 0.03, 0.5, 0.99]) {
    const offset = (state, time) =>
      passengerOffset(-3.2, slot, state, time, 18);
    expect(offset("closed", 0)).toBe(-3.2);
    expect(offset("boarding", 18)).toBe(-3.2);
    for (let t = 18; t >= 0; t -= 0.1) {
      const x = offset("boarding", t);
      if (x !== null) expect(x).toBeLessThan(-2);
    }
    expect(offset("ready", 0)).toBeNull();
    expect(offset("closing", 3)).toBeNull();
  }
});
