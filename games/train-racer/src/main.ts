import { controls, held, releaseAll, mobile } from "./touch";
import { personal, opponent as best, saveLap, standings } from "./family";
import {
  courseName,
  peckham,
  adventure,
  altitude,
  medals,
  tunnel,
  gap,
} from "./course";
import { map, updateMap } from "./map";
import { setEcho, wind } from "./effects";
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
import { edge, maxLean, cornerFactor } from "./rock";
import { Race, approach, config, type Failure } from "./race";
import {
  animateScenery,
  obstacles,
  resetScenery,
  stepScenery,
  scene,
  camera,
  renderer,
  place,
  cars,
  title,
  ghost,
} from "./world";
import { Wagons, centre } from "./wagons";
const tips: Record<Failure, string> = {
  gap: mobile ? "MISSED JUMP · TAP HOP" : "MISSED JUMP · PRESS SPACE",
  early: "JUMP SHORT · HOP LATER",
  slow: "JUMP SHORT · GO FASTER",
  bridge: "OFF BRIDGE · JUMP STRAIGHT",
  speed: "TOO FAST · BRAKE EARLIER",
  lean: "TIPPED · LEAN INTO BEND",
};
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
  [peckham ? 2 : adventure ? 1 : 0].setAttribute("aria-current", "page");
if (peckham) {
  document.title = "Peckham Loop • Kelly’s Arcade";
  document.querySelector("h1")!.innerHTML = "PECKHAM<br><span>LOOP</span>";
}
function time(t: number) {
  return (t / 60).toFixed(2) + "s";
}
const finish = el("finish");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const baseFov = camera.fov;
function resetSpeed() {
  camera.fov = baseFov;
  camera.updateProjectionMatrix();
  wind(0);
}
function show() {
  finish.hidden = true;
  resetSpeed();
  releaseAll();
  map.hidden = true;
  setEcho(false);
  active = running = false;
  ghost.visible = false;
  menu.hidden = false;
  hud.hidden = true;
  notice.textContent = "";
  notice.classList.remove("tip");
  el("info").textContent =
    "Pass all 4 stations in order · No stops needed · " +
    (personal ? "Best " + time(personal.ticks) + " · " : "") +
    `Gold ${medals[0]}s / Silver ${medals[1]}s / Bronze ${medals[2]}s`;
  el("start").textContent = "RACE   ›";
  renderer.domElement.style.filter = "";
  title();
  clearEffects();
}
el("family").addEventListener("close", () => {
  if (!active) show();
});
show();
const keys = new Set<string>();
function results(ticks: number, prior?: number) {
  show();
  menu.hidden = true;
  finish.hidden = false;
  const rows = standings(ticks);
  const self = rows.find((e) => e.you)!;
  const medal =
    ["Gold", "Silver", "Bronze"][medals.findIndex((m) => ticks <= m * 60)] ??
    "Finished";
  el("resultTitle").textContent = self.name + " · " + courseName;
  el("lapTime").textContent = time(ticks);
  el("peakSpeed").textContent =
    "Top speed  " + Math.round(race.peakSpeed * 3.6) + " km/h";
  el("award").textContent =
    medal +
    (prior === undefined
      ? " · First lap"
      : ticks < prior
        ? " · New personal best"
        : ticks === prior
          ? " · Equal best"
          : "");
  el("delta").textContent =
    prior === undefined
      ? "Gold target " + medals[0] + "s"
      : ticks === prior
        ? "Personal best " + time(prior)
        : time(Math.abs(ticks - prior)) +
          (ticks < prior ? " faster than your old best" : " behind your best");
  el("placing").textContent =
    rows.length > 1
      ? "This lap · #" + self.rank + " of " + rows.length
      : "First driver on the board";
  const list = el("times");
  list.replaceChildren();
  for (const entry of rows) {
    const row = document.createElement("li");
    if (entry.you) row.className = "current";
    const diff = entry.ticks - ticks;
    for (const label of [
      String(entry.rank),
      entry.name,
      time(entry.ticks),
      entry.you
        ? "You"
        : diff === 0
          ? "Tie"
          : (diff > 0 ? "+" : "−") + time(Math.abs(diff)),
    ]) {
      const cell = document.createElement("div");
      cell.textContent = label;
      row.append(cell);
    }
    list.append(row);
  }
  list.scrollTop =
    list.querySelector<HTMLElement>(".current")!.offsetTop -
    list.clientHeight / 2;
  el("comparison").textContent =
    rows.length > 1
      ? "Other drivers’ best laps · gaps to you"
      : "Add another driver in Family leaderboard.";
}
el("retry").onclick = () => start();
el("home").onclick = () => show();
function start() {
  finish.hidden = true;
  resetSpeed();
  releaseAll();
  unlock();
  clearEffects();
  jump = false;
  resetScenery();
  race = new Race(obstacles);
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
  if (e.target === el("home") && ["Space", "Enter"].includes(e.code)) return;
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
  wind(0);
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
  const steer = down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft");
  if (!running) {
    // Practise before the start without starting the clock.
    if (!race.ticks) race.rockOnRails(steer);
    return;
  }
  const inAir = race.rock.height > 0;
  const old = race.cp;
  const wasFree = race.free;
  race.step(gas, steer, jump);
  if (inAir && !race.rock.height && !race.free) impact();
  stepScenery();
  if (race.collision === "tree") {
    // Don't replay the crash on every tiny bounce under sustained throttle.
    if (Math.abs(race.treeImpact) > 2) {
      derail();
      const percent = Math.round(Math.abs(race.v / race.treeImpact) * 100);
      message =
        percent > 100
          ? "TREE BOOST  +" + (percent - 100) + "%"
          : "REBOUND  " + percent + "%";
      until = race.blockedDirection ? 0 : race.ticks + 42;
    }
  } else if (race.collision) impact();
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
      : "STATION " + race.cp + "   ✓";
    until = race.ticks + 55;
    if (race.cp === 5) {
      const t = race.ticks;
      const prior = personal?.ticks;
      saveLap({ ticks: t, history: race.history, splits: race.splits });
      results(t, prior);
    }
  }
}
const meter = el("balance");
meter.style.setProperty("--edge", (50 * edge) / maxLean + "%");
function bendHint(direction: number, angle: number) {
  const change = Math.round((cornerFactor(angle, direction) - 1) * 100);
  if (change > 0)
    return (direction > 0 ? "Right" : "Left") + " bend · +" + change + "%";
  const prompt = direction > 0 ? "Lean right" : "Lean left";
  return change < 0 ? change + "% · " + prompt : prompt;
}
function balanceMeter(direction: number) {
  const { angle, height, balanced } = race.rock;
  const boosting = running && race.boosting;
  const airborne = height > 0;
  meter.hidden = race.free || race.settling > 0;
  if (meter.hidden) return;
  meter.classList.toggle("boosting", boosting);
  meter.classList.toggle("airborne", airborne);
  meter.classList.toggle("left-bend", !airborne && direction < 0);
  meter.classList.toggle("right-bend", !airborne && direction > 0);
  el("needle").style.left = 50 + (50 * angle) / maxLean + "%";
  el("stunt").textContent = airborne
    ? "AIRTIME"
    : balanced
      ? "TWO WHEELS"
      : "ROCK";
  el("boost").textContent = boosting ? "BOOST" : "";
  el("rockHint").textContent = airborne
    ? "Landing on the rails"
    : direction
      ? bendHint(direction, angle)
      : boosting
        ? "Up to " + Math.round(config.balanceSpeed * 3.6) + " km/h"
        : balanced
          ? mobile
            ? "Hold GO to boost"
            : "Hold W to boost"
          : "Switch sides every second";
}
function draw() {
  const { p, v, s, free, ticks } = race;
  el("pad").classList.toggle("on-rails", !free);
  const {
    level,
    direction,
    target: brakeTarget,
  } = approach(s, free ? 0 : v, race.rock.cornerLean);
  balanceMeter(direction);
  place(cars[0], p);
  for (let i = 1; i < 3; i++) {
    const car = cars[i],
      body = wagons?.coaches[i - 1];
    car.children[car.children.length - 1].visible = !body;
    if (!body) {
      const coach = race.track(s - 7.4 * i);
      coach.lean = p.lean;
      coach.y = p.y;
      place(car, coach);
    } else {
      const q = body.quaternion,
        b = body.position;
      car.quaternion.set(q.x, q.y, q.z, q.w);
      car.position.set(b.x, b.y + altitude(b.z), b.z);
      car.translateY(-centre);
      if (!free) {
        place(target, race.track(s - 7.4 * i));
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
  el("speed").textContent =
    (v < -0.15 ? "R  " : "") + Math.round(Math.abs(v) * 3.6) + " KM/H";
  el("gate").textContent = race.cp >= 4 ? "FINISH" : "STN  " + race.cp + " / 4";
  el("speed").className = level;
  const danger = level === "danger" || level === "urgent";
  notice.style.color = danger ? "#ffcc33" : "white";
  const failure = running && !race.blockedDirection && race.failure;
  notice.classList.toggle("tip", !!failure);
  notice.textContent = failure
    ? tips[failure]
    : drivingHint(danger, brakeTarget);
}
function drivingHint(danger: boolean, brakeTarget: number) {
  const { free, v, s, ticks } = race;
  if (!running) return mobile ? "HOLD GO TO START" : "HOLD W TO GO";
  if (race.blockedDirection > 0)
    return mobile ? "TREE · HOLD BRAKE TO REVERSE" : "TREE · HOLD S TO REVERSE";
  if (race.blockedDirection < 0)
    return mobile ? "TREE · HOLD GO TO MOVE" : "TREE · HOLD W TO MOVE";
  if (free && ticks < until) return message;
  if (free && v < -config.reverseSpeed)
    return mobile
      ? "REBOUND · HOLD GO TO SLOW"
      : "REBOUND · HOLD W / ↑ TO SLOW";
  if (race.switching) return "SWITCHING TRACKS";
  if (free)
    return mobile ? "OFF TRACK · STEER ◀ ▶" : "OFF TRACK  ·  STEER A / D";
  if (adventure && s > gap - Math.max(100, v * 1.9) && s < gap) {
    if (s > gap - Math.max(12, v * 0.54))
      return mobile ? "TAP HOP NOW" : "SPACE · HOP NOW";
    return "BROKEN BRIDGE · GET READY";
  }
  if (danger)
    return "BRAKE  ▼  " + Math.floor((brakeTarget * 3.6) / 5) * 5 + " KM/H";
  if (race.canSwitch && !race.express)
    return mobile ? "▶ + HOP · EXPRESS" : "D + SPACE · EXPRESS";
  if (race.express) return "EXPRESS · BOOST";
  if (adventure && s > 1440 && s < 1540)
    return s > 1510 ? "HOP NOW · STEER BETWEEN FLAGS" : "SHORTCUT · GET READY";
  return ticks < until ? message : "";
}
function frame(now: number) {
  const dt = Math.min(0.2, (now - previous) / 1000);
  acc += dt;
  previous = now;
  while (acc >= config.dt) {
    if (active) tick();
    acc -= config.dt;
  }
  if (active) {
    const speed = Math.min(1, Math.abs(race.v) / config.speed);
    const target = baseFov + (reduced.matches ? 0 : 21 * speed ** 2);
    camera.fov += (target - camera.fov) * (1 - Math.exp(-5 * dt));
    camera.updateProjectionMatrix();
    wind(running ? speed ** 3 : 0);
    draw();
  }
  const level = el("speed").className;
  const braking = held("KeyS") || keys.has("KeyS") || keys.has("ArrowDown");
  effects(
    dt,
    running ? Math.abs(race.v) : 0,
    active && !race.free && !race.rock.height,
    level === "urgent" ? 2 : level === "danger" || braking ? 1 : 0,
  );
  animateScenery(now / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
