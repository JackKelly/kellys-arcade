import { controls, held, releaseAll, mobile } from "./touch";
import { personal, opponent as best, saveLap } from "./family";
import { adventure, altitude, medals, tunnel, gap } from "./course";
import { map, updateMap } from "./map";
import { setEcho } from "./effects";
import { Object3D } from "three";
import {
  unlock,
  toggle,
  whistle,
  effects,
  clearEffects,
  impact,
  derail,
} from "./effects";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/barlow-condensed/latin-700.css";
import { Race, rail, warning, config } from "./race";
import {
  animateScenery,
  scene,
  camera,
  renderer,
  place,
  cars,
  title,
  ghost,
} from "./world";
import { Wagons, centre } from "./wagons";
const target = new Object3D();
let wide = 0;
let wagons: Wagons | undefined,
  nextHit = 0;
const el = (id: string) => document.getElementById(id)!;
const menu = el("menu"),
  hud = el("hud"),
  notice = el("notice");
let race = new Race(),
  active = false,
  running = false,
  message = "",
  until = 0;
document
  .querySelectorAll("nav a")
  [adventure ? 1 : 0].setAttribute("aria-current", "page");
function time(t: number) {
  return (t / 60).toFixed(2) + "s";
}
function show(result = "") {
  releaseAll();
  map.hidden = true;
  setEcho(false);
  active = running = false;
  ghost.visible = false;
  menu.hidden = false;
  hud.hidden = true;
  notice.textContent = "";
  el("info").textContent =
    (result ? result + "  •  " : "") +
    (personal ? "Best " + time(personal.ticks) + " · " : "") +
    `Gold ${medals[0]}s / Silver ${medals[1]}s / Bronze ${medals[2]}s`;
  el("start").textContent = result ? "RACE AGAIN   ›" : "RACE   ›";
  renderer.domElement.style.filter = "";
  title();
  clearEffects();
}
el("family").addEventListener("close", () => {
  if (!active) show();
});
show();
const keys = new Set<string>();
function start() {
  releaseAll();
  unlock();
  clearEffects();
  jump = false;
  race = new Race();
  wagons = undefined;
  wide = 0;
  map.hidden = false;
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
  if (
    document.querySelector("dialog[open]") ||
    (e.target === el("standings") && ["Space", "Enter"].includes(e.code))
  )
    return;
  if (e.repeat || (e.target instanceof HTMLAnchorElement && e.code === "Enter"))
    return;
  if (e.code === "KeyM") {
    toggle();
    return;
  }
  if (e.target === el("sound") && ["Space", "Enter"].includes(e.code)) return;
  keys.add(e.code);
  action(e.code);
};
function action(code: string) {
  unlock();
  if (code === "KeyH") whistle();

  if (code === "Escape") show();
  if (
    code === "KeyR" ||
    (!active && ["Enter", "KeyW", "ArrowUp", "Space"].includes(code))
  )
    start();
  if (active && code === "Backspace") {
    race.respawn();
    wagons = undefined;
    wide = 0;
  }
  if (active && code === "Space" && running) jump = true;
}
controls(action);
if (mobile) {
  document.body.append(el("sound"));
}
onkeyup = (e) => keys.delete(e.code);
function pause() {
  releaseAll();
  jump = false;
  keys.clear();
  running = false;
}
onblur = pause;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
let jump = false,
  previous = performance.now(),
  acc = 0;
function tick() {
  const down = (a: string, b: string) =>
    Number(held(a) || keys.has(a) || keys.has(b));
  const gas = held("KeyS")
    ? -1
    : down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown");
  if (gas) running = true;
  if (!running) return;
  const old = race.cp;
  const wasFree = race.free;
  race.step(gas, down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"), jump);
  if (race.free) {
    if (!wasFree) {
      wagons = new Wagons(race, race.derailDelay > 0);
      if (wagons.crash) derail();
      nextHit = race.ticks + 10;
    }
    wagons?.step(race);
    if (wagons && wagons.impact > 6 && race.ticks >= nextHit) {
      impact();
      nextHit = race.ticks + 12;
    }
  } else if (race.settling) {
    wagons?.step(race);
  } else if (wagons) {
    impact();
    wagons = undefined;
  }
  wide += ((race.free && wagons?.crash ? 1 : 0) - wide) * 0.09;
  jump = false;
  if (old !== race.cp) {
    const diff = race.ticks - (best?.splits[old] ?? 0);
    message = best
      ? (diff > 0 ? "+" : "") + time(diff)
      : "GATE " + race.cp + "   ✓";
    until = race.ticks + 55;
    if (race.cp === 5) {
      const t = race.ticks;
      const improved = saveLap({
        ticks: t,
        history: race.history,
        splits: race.splits,
      });
      show(
        (improved ? "NEW BEST · " : "") +
          (t <= medals[0] * 60
            ? "GOLD"
            : t <= medals[1] * 60
              ? "SILVER"
              : t <= medals[2] * 60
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
  el("pad").classList.toggle("on-rails", !free);
  place(cars[0], p);
  for (let i = 1; i < 3; i++) {
    const car = cars[i],
      body = wagons?.coaches[i - 1];
    car.children[car.children.length - 1].visible = !body;
    if (!body) place(car, rail(s - 7.4 * i));
    else {
      const q = body.quaternion,
        b = body.position;
      car.quaternion.set(q.x, q.y, q.z, q.w);
      car.position.set(b.x, b.y + altitude(b.z), b.z);
      car.translateY(-centre);
      if (!free) {
        place(target, rail(s - 7.4 * i));
        car.quaternion.slerp(target.quaternion, race.blend);
        car.position.lerp(target.position, race.blend);
      }
    }
  }
  const replay = best?.history[Math.floor(ticks / 3) - 1];
  updateMap(p, race.cp, replay);
  const inside = tunnel(p.x, p.z);
  setEcho(inside);
  renderer.domElement.style.filter = inside
    ? "brightness(.48) saturate(.8)"
    : "";
  ghost.visible = !!replay;
  if (replay) place(ghost, replay);
  const dx = Math.sin(p.a),
    dz = -Math.cos(p.a);

  const back = 26 + wide * 5;
  camera.position.set(
    p.x - back * dx,
    altitude(p.z - back * dz) + 13 + wide * 6 + p.y * 0.6,
    p.z - back * dz,
  );
  camera.lookAt(
    p.x + (10 - wide * 14) * dx,
    altitude(p.z + 10 * dz) + 1 + p.y * 0.4,
    p.z + (10 - wide * 14) * dz,
  );
  el("clock").textContent =
    time(ticks) + "  /  " + (best ? time(best.ticks) : "—");
  el("speed").textContent = Math.round(Math.abs(v) * 3.6) + " KM/H";
  el("gate").textContent = "GATES  " + race.cp + " / 4";
  const level = free ? "" : warning(s, v);
  el("speed").className = level;
  const danger = level === "danger" || level === "urgent";
  notice.style.color = danger ? "#ffcc33" : "white";
  notice.textContent = !running
    ? mobile
      ? "HOLD GO TO START"
      : "HOLD W TO GO"
    : race.missed
      ? "MISSED THE GAP · TRY AGAIN"
      : adventure && !free && s > gap - Math.max(100, v * 1.9) && s < gap
        ? s > gap - Math.max(12, v * 0.54)
          ? mobile
            ? "TAP HOP NOW"
            : "SPACE · HOP NOW"
          : "BROKEN BRIDGE · GET READY"
        : adventure && !free && !danger && s > 1440 && s < 1540
          ? s > 1510
            ? "HOP NOW · STEER BETWEEN FLAGS"
            : "SHORTCUT · GET READY"
          : free
            ? mobile
              ? "OFF TRACK · STEER ◀ ▶"
              : "OFF TRACK  ·  STEER A / D"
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
  const braking = held("KeyS") || keys.has("KeyS") || keys.has("ArrowDown");
  effects(
    dt,
    running ? Math.abs(race.v) : 0,
    active && !race.free,
    level === "urgent" ? 2 : level === "danger" || braking ? 1 : 0,
  );
  animateScenery(now / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
