import { it, expect } from "vitest";
import { Race } from "./race";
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
