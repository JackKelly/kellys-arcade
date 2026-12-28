import { it, expect, vi } from "vitest";
vi.hoisted(() => vi.stubGlobal("location", { search: "?course=adventure" }));
import { Race, rail } from "./race";
it("finishes the mountain loop", () => {
  const r = new Race();
  while (r.ticks < 7500 && r.cp < 5) {
    r.step(r.s < 1420 ? 1 : r.v > 33 ? -1 : 1, 0, r.s >= 333 && r.s < 335);
    if (r.free && r.s > 400) break;
  }
  expect(r.cp).toBe(5);
  expect(r.ticks / 60).toBeLessThan(90);
});
it("can jump the shortcut and rejoin before gate three", () => {
  const r = new Race();
  r.s = 1525;
  r.p = rail(r.s);
  r.v = 46;
  r.cp = 2;
  r.step(1, 0, true);
  for (let i = 0; i < 500 && r.free; i++) r.step(1);
  expect(r.s).toBeGreaterThan(2000);
  expect(r.free).toBe(false);
});
it("returns to the run-up when the jump is missed", () => {
  const r = new Race();
  while (!r.failure && r.ticks < 1000) r.step(1);
  expect(r.cp).toBe(1);
  expect(r.s).toBe(205);
  expect(r.failure).toBe("gap");
  for (let i = 0; i < 100; i++) r.step(1);
  expect(r.failure).toBe("gap");
  for (let i = 0; i < 50; i++) r.step(1);
  expect(r.failure).toBeUndefined();
});
it.each([310, 330, 340])(
  "clears the viaduct at full throttle from %i m",
  (start) => {
    const r = new Race();
    while (r.s < start && r.ticks < 700) r.step(1);
    r.step(1, 0, true);
    for (let i = 0; i < 100; i++) r.step(1);
    expect(r.free).toBe(false);
    expect(r.s).toBeGreaterThan(438);
  },
);

it.each([
  [310, 55, "early"],
  [341, 18, "slow"],
] as const)(
  "distinguishes a short jump from a missed hop at %i m",
  (start, speed, reason) => {
    const r = new Race();
    r.s = start;
    r.p = rail(start);
    r.v = speed;
    r.cp = 1;
    r.step(0, 0, true);
    for (let i = 0; i < 100 && !r.failure; i++) r.step(0);
    expect(r.failure).toBe(reason);
    expect(r.s).toBe(205);
  },
);
