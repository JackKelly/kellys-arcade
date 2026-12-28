import { expect, it, vi } from "vitest";

it.each(["classic", "adventure", "peckham"])(
  "builds smooth, signed banks and hills on %s",
  async (course) => {
    vi.resetModules();
    vi.stubGlobal("location", { search: "?course=" + course });
    try {
      const { samples, gates, bank, length, rail } = await import("./race");
      const { altitude } = await import("./course");
      const heights = samples.map((p) => altitude(p.z));
      const rolls = samples.map((p) => p.roll ?? 0);
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(12);
      expect(Math.max(...rolls)).toBeGreaterThan(0.35);
      expect(Math.min(...rolls)).toBeLessThan(-0.35);
      for (const gate of gates) expect(Math.abs(gate.roll!)).toBe(0);
      const changes = rolls.map((r, i) => Math.abs(r - bank(i + 1)));
      expect(Math.max(...changes)).toBeLessThan(0.03);
      for (const extreme of [Math.max(...rolls), Math.min(...rolls)]) {
        const i = rolls.indexOf(extreme);
        expect(
          extreme * Math.sin(rail(i + 10).a - rail(i - 10).a),
        ).toBeGreaterThan(0);
        expect(bank(i + 0.5)).toBeCloseTo((bank(i) + bank(i + 1)) / 2);
      }
      expect(bank(-1)).toBe(bank(length - 1));
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  },
);
