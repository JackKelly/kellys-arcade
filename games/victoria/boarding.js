// Offsets in metres from track centre. The yellow line is at -2.42,
// the platform edge at -1.60. Never place a model on the rail bed.
export function passengerOffset(waiting, slot, doors, remaining, dwell) {
  if (doors === "closed") return waiting;
  if (doors !== "boarding") return null;
  const progress = 1 - remaining / dwell;
  const departure = 0.14 + 0.84 * slot;
  if (progress >= departure) return null;
  const t = Math.max(0, 1 - (departure - progress) / 0.13);
  return waiting + (-2.02 - waiting) * t * t * (3 - 2 * t);
}
