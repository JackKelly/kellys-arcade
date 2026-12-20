import {
  unlock,
  toggle,
  whistle,
  effects,
  clearEffects,
  impact,
} from "./effects";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/barlow-condensed/latin-700.css";
import { Race, rail, warning, config, type Pose } from "./race";
import { scene, camera, renderer, place, cars, title, ghost } from "./world";
const el = (id: string) => document.getElementById(id)!;
const menu = el("menu"),
  hud = el("hud"),
  notice = el("notice");
let race = new Race(),
  active = false,
  running = false,
  message = "",
  until = 0;
type Best = { ticks: number; history: Pose[]; splits: number[] };
let best: Best | undefined;
try {
  best = JSON.parse(localStorage.alpine1);
} catch {}
function time(t: number) {
  return (t / 60).toFixed(2) + "s";
}
function show(result = "") {
  active = running = false;
  ghost.visible = false;
  menu.hidden = false;
  hud.hidden = true;
  notice.textContent = "";
  el("info").textContent =
    (result ? result + "  •  " : "") +
    (best
      ? "Best " + time(best.ticks)
      : "Gold 30s   /   Silver 36s   /   Bronze 45s");
  el("start").textContent = result ? "RACE AGAIN   ›" : "RACE   ›";
  title();
  clearEffects();
}
show();
const keys = new Set<string>();
function start() {
  unlock();
  clearEffects();
  jump = false;
  race = new Race();
  active = true;
  running = false;
  menu.hidden = true;
  hud.hidden = false;
  until = 0;
}
el("start").onclick = () => {
  start();
  el("start").blur();
};
onkeydown = (e) => {
  if (e.repeat) return;
  if (e.code === "KeyM") {
    toggle();
    return;
  }
  if (e.target === el("sound") && ["Space", "Enter"].includes(e.code)) return;
  unlock();
  if (e.code === "KeyH") whistle();
  keys.add(e.code);
  if (e.code === "Escape") show();
  if (
    e.code === "KeyR" ||
    (!active && ["Enter", "KeyW", "ArrowUp", "Space"].includes(e.code))
  )
    start();
  if (active && e.code === "Backspace") race.respawn();
  if (active && e.code === "Space" && running) jump = true;
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => {
  keys.clear();
  running = false;
};
let jump = false,
  previous = performance.now(),
  acc = 0;
function tick() {
  const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const gas = down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown");
  if (gas) running = true;
  if (!running) return;
  const old = race.cp;
  const wasFree = race.free;
  race.step(gas, down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"), jump);
  if (wasFree && !race.free) impact();
  jump = false;
  if (old !== race.cp) {
    const diff = race.ticks - (best?.splits[old] ?? 0);
    message = best
      ? (diff > 0 ? "+" : "") + time(diff)
      : "GATE " + race.cp + "   ✓";
    until = race.ticks + 55;
    if (race.cp === 5) {
      const t = race.ticks;
      if (!best || best.ticks > t) {
        best = { ticks: t, history: race.history, splits: race.splits };
        try {
          localStorage.alpine1 = JSON.stringify(best);
        } catch {}
      }
      show(
        (t <= 1800
          ? "GOLD"
          : t <= 2160
            ? "SILVER"
            : t <= 2700
              ? "BRONZE"
              : "FINISH") +
          "   " +
          time(t),
      );
    }
  }
}
function draw() {
  const { p, v, s, free, ticks } = race;
  place(cars[0], p);
  for (let i = 1; i < 3; i++) {
    const car = cars[i],
      lead = cars[i - 1].position;
    if (!free) place(car, rail(s - 6.3 * i));
    else {
      const delta = car.position.clone().sub(lead);
      delta.y = 0;
      car.position.copy(lead).add(delta.normalize().multiplyScalar(6.3));
      car.position.y = p.y * (1 - i * 0.26);
      car.rotation.y = Math.atan2(delta.x, delta.z);
    }
  }
  const replay = best?.history[Math.floor(ticks / 3) - 1];
  ghost.visible = !!replay;
  if (replay) place(ghost, replay);
  const dx = Math.sin(p.a),
    dz = -Math.cos(p.a);
  camera.position.set(p.x - 23 * dx, 12 + p.y * 0.6, p.z - 23 * dz);
  camera.lookAt(p.x + 11 * dx, 1 + p.y * 0.4, p.z + 11 * dz);
  el("clock").textContent =
    time(ticks) + "  /  " + (best ? time(best.ticks) : "—");
  el("speed").textContent = Math.round(Math.abs(v) * 3.6) + " KM/H";
  el("gate").textContent = "GATES  " + race.cp + " / 4";
  const level = free ? "" : warning(s, v);
  el("speed").className = level;
  const danger = level === "danger" || level === "urgent";
  notice.style.color = danger ? "#ffcc33" : "white";
  notice.textContent = !running
    ? "HOLD W TO GO"
    : free
      ? "OFF TRACK  ·  STEER A / D"
      : danger
        ? "BRAKE  ▼  120 KM/H"
        : ticks < until
          ? message
          : "";
}
function frame(now: number) {
  const dt = Math.min(0.2, (now - previous) / 1000);
  acc += dt;
  previous = now;
  while (acc >= config.dt) {
    if (active) tick();
    acc -= config.dt;
  }
  if (active) draw();
  const level = el("speed").className;
  const braking = keys.has("KeyS") || keys.has("ArrowDown");
  effects(
    dt,
    running ? Math.abs(race.v) : 0,
    active && !race.free,
    level === "urgent" ? 2 : level === "danger" || braking ? 1 : 0,
  );
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
