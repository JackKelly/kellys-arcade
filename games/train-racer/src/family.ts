import { medals, recordKey, courseName } from "./course";
import type { Pose } from "./race";
type Lap = { ticks: number; history: Pose[]; splits: number[] };
const dialog = document.querySelector<HTMLDialogElement>("#family")!;
const drivers = document.querySelector<HTMLSelectElement>("#driver")!;
const nameInput = document.querySelector<HTMLInputElement>("#nickname")!;
const ghostSelect = document.querySelector<HTMLSelectElement>("#opponent")!;
const open = document.querySelector<HTMLButtonElement>("#standings")!;
const rows = document.querySelector("#scores")!;
const warning = document.querySelector("#storage")!;
const memory = new Map<string, string>();
function read(key: string) {
  try {
    return JSON.parse(memory.get(key) ?? localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  const data = JSON.stringify(value);
  memory.set(key, data);
  try {
    localStorage.setItem(key, data);
  } catch {
    warning.textContent = "Storage unavailable or full. Changes are temporary.";
  }
}
const names: string[] = read("express.drivers") ?? ["Player 1"];
let driver: string = read("express.active") ?? names[0];
let rival: string = read(recordKey + ".ghost") ?? "";
if (rival === driver) rival = "";
const key = (name: string) =>
  name === "Player 1" ? recordKey : recordKey + ".lap." + name;
function lap(name: string): Lap | undefined {
  return read(key(name)) ?? undefined;
}
export let personal = lap(driver);
export let opponent = lap(rival || driver);
// A slower lap can still set a new two-wheel record.
export function saveBalance(points: number) {
  const id = recordKey + ".balance." + driver;
  const previous: number = read(id) ?? 0;
  if (points > previous) write(id, points);
  return Math.max(previous, points);
}
export function saveLap(run: Lap) {
  if (personal && personal.ticks <= run.ticks) return false;
  personal = run;
  if (!rival || rival === driver) opponent = run;
  write(key(driver), {
    ...run,
    history: run.history.map(({ x, y, z, a, roll, lean }) => ({
      x: +x.toFixed(2),
      y: +y.toFixed(2),
      z: +z.toFixed(2),
      a: +a.toFixed(4),
      lean: lean ? +lean.toFixed(4) : undefined,
      roll: roll ? +roll.toFixed(4) : undefined,
    })),
  });
  refresh();
  return true;
}
function refresh() {
  const ranked = names
    .map((name) => ({ name, ticks: lap(name)?.ticks }))
    .sort((a, b) => (a.ticks ?? Infinity) - (b.ticks ?? Infinity));
  drivers.replaceChildren(...names.map((n) => new Option(n, n)));
  drivers.value = driver;
  ghostSelect.replaceChildren(new Option("Personal best", ""));
  rows.replaceChildren();
  ranked.forEach(({ name, ticks }, i) => {
    if (ticks && name !== driver) ghostSelect.add(new Option(name, name));
    const row = document.createElement("li");
    const medal = ticks
      ? ["Gold", "Silver", "Bronze"][medals.findIndex((t) => ticks <= t * 60)]
      : "";
    for (const value of [
      ticks ? String(i + 1) : "–",
      name,
      medal ?? "",
      ticks ? (ticks / 60).toFixed(2) + "s" : "No lap",
    ]) {
      const cell = document.createElement("div");
      cell.textContent = value;
      row.append(cell);
    }
    if (name === driver) row.className = "current";
    rows.append(row);
  });
  ghostSelect.value = rival;
  open.textContent =
    "Family leaderboard · " + driver + (rival ? " vs " + rival : "");
}
function choose(name: string) {
  driver = name;
  write("express.active", driver);
  personal = lap(driver);
  if (rival === driver) {
    rival = "";
    write(recordKey + ".ghost", "");
  }
  opponent = lap(rival || driver);
  refresh();
}
document.querySelector("#courseName")!.textContent = courseName;
drivers.onchange = () => choose(drivers.value);
ghostSelect.onchange = () => {
  rival = ghostSelect.value;
  write(recordKey + ".ghost", rival);
  opponent = lap(rival || driver);
  refresh();
};
document.querySelector<HTMLFormElement>("#addDriver")!.onsubmit = (e) => {
  e.preventDefault();
  const n = nameInput.value.trim();
  if (!n) return;
  const existing = names.find((v) => v.toLowerCase() === n.toLowerCase());
  if (!existing) {
    names.push(n);
    write("express.drivers", names);
  }
  choose(existing ?? n);
  nameInput.value = "";
};
open.onclick = () => dialog.showModal();
dialog.onclose = () => open.blur();
refresh();

// Compare this attempt with each other driver's fastest lap on this course.
export function standings(ticks: number) {
  const entries = names
    .flatMap((name) => {
      const t = name === driver ? ticks : lap(name)?.ticks;
      return t ? [{ name, ticks: t, you: name === driver }] : [];
    })
    .sort((a, b) => a.ticks - b.ticks);
  return entries.map((entry) => ({
    ...entry,
    rank: 1 + entries.findIndex((e) => e.ticks === entry.ticks),
  }));
}
