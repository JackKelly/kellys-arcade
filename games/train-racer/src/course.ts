export const adventure =
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).get("course") === "adventure";
export const peckham =
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).get("course") === "peckham";
export const courseName = peckham
  ? "Peckham Loop"
  : adventure
    ? "Alpine Adventure"
    : "Alpine Express";
// West is up. The Victoria line swings south at Denmark Hill before a fictional return via the Rye.
export const londonPoints = [
  [0, 0],
  [0, -110],
  [18, -235],
  [8, -350],
  [-70, -450],
  [-200, -495],
  [-295, -425],
  [-290, -310],
  [-180, -215],
  [-150, -130],
  [-222, -25],
  [-255, 110],
  [-178, 230],
  [-52, 225],
  [15, 138],
  [0, 75],
];
export const recordKey = peckham
  ? "peckham1"
  : adventure
    ? "alpineAdventure1"
    : "alpine1";
export const medals = peckham
  ? [42, 52, 65]
  : adventure
    ? [75, 90, 110]
    : [30, 36, 45];
export const points = [
  [0, 0],
  [0, -180],
  [0, -300],
  [0, -440],
  [50, -540],
  [160, -590],
  [300, -590],
  [470, -590],
  [605, -520],
  [650, -380],
  [650, -210],
  [650, -120],
  [540, -60],
  [470, 20],
  [510, 105],
  [650, 160],
  [650, 250],
  [570, 400],
  [400, 475],
  [270, 390],
  [190, 470],
  [50, 425],
  [0, 270],
  [0, 130],
];
export const gap = 350;
// Shared by the ground, railway, off-road driving and camera. Flat crests
// and valleys keep the slope continuous as the circuit changes direction.
export function smooth(t: number) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}
function hill(z: number, start: number, summit: number, end: number) {
  return (
    smooth((z - start) / (summit - start)) * smooth((end - z) / (end - summit))
  );
}
export function altitude(z: number) {
  if (adventure)
    return 48 * smooth((-z - 45) / 245) + 29 * hill(z, 166, 322, 490);
  if (peckham)
    return (
      15 * hill(-z, 42, 197, 348) +
      11 * hill(-z, 348, 461, 578) +
      14 * hill(z, 36, 167, 294)
    );
  return 20 * hill(-z, 34, 168, 310) + 18 * hill(z, 29, 159, 286);
}
export function slope(z: number) {
  return (altitude(z - 1) - altitude(z + 1)) / 2;
}
export function tunnel(x: number, z: number) {
  return adventure && x > 215 && x < 420 && z < -570;
}
