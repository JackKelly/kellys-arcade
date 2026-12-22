import { Run, stations, mph } from "./drive";
import { world } from "./scene";
const el = (id) => document.getElementById(id);
let scheduled = 0,
  r = new Run(),
  paused = true,
  draw,
  data,
  images = {},
  ctx,
  master,
  hum,
  motor,
  roll;
const text = (id, value) => {
  if (el(id).textContent !== value) el(id).textContent = value;
};
const dist = (d) =>
  d >= 1000 ? (d / 1000).toFixed(2) + " km" : d.toFixed(d < 20 ? 1 : 0) + " m";
const clock = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)]
    .map((i) => String(i).padStart(2, "0"))
    .join(":");
function audio() {
  if (!window.AudioContext) return;
  if (ctx) {
    ctx.resume();
    return;
  }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.45;
  master.connect(ctx.destination);
  hum = ctx.createOscillator();
  motor = ctx.createGain();
  motor.gain.value = 0;
  hum.type = "triangle";
  hum.connect(motor).connect(master);
  hum.start();
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const a = noise.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  roll = ctx.createGain();
  roll.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = 520;
  src.connect(filter).connect(roll).connect(master);
  src.start();
}
function chime(freq, n = 1) {
  if (!ctx) return;
  for (let i = 0; i < n; i++) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + i * 0.42;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.3);
  }
}
el("sound").onclick = () => {
  if (!master) return;
  master.gain.value = master.gain.value ? 0 : 0.45;
  text("sound", master.gain.value ? "Sound on" : "Sound off");
};
function chart() {
  const c = el("chart").getContext("2d");
  c.drawImage(images.london, 0, 0, 1500, 1000);
  c.fillStyle = "#07151c66";
  c.fillRect(0, 0, 1500, 1000);
  const point = ([x, z]) => [(x + 6500) / 5, (z + 3500) / 5];
  c.beginPath();
  for (const p of data.route) c.lineTo(...point(p));
  c.lineJoin = "round";
  for (const [color, w] of [
    ["#07191e", 22],
    ["#9cf4ca", 11],
  ]) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
  for (const [p, label, x, y] of [
    [data.route[0], "Peckham Rye", -260, -85],
    [[-1404, 232], "Denmark Hill", -215, 95],
    [data.route.at(-1), "Victoria", 42, 17],
  ]) {
    const [u, v] = point(p);
    c.fillStyle = "#fff";
    c.lineWidth = 9;
    c.beginPath();
    c.arc(u, v, 18, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#112429";
    c.stroke();
    c.font = "bold 48px system-ui";
    c.lineWidth = 12;
    c.strokeText(label, u + x, v + y);
    c.fillText(label, u + x, v + y);
  }
  let d = r.s;
  for (let i = 1; i < data.route.length; i++) {
    const [x, z] = data.route[i - 1],
      [u, v] = data.route[i],
      len = Math.hypot(x - u, z - v);
    if (d <= len) {
      c.beginPath();
      c.arc(
        ...point([x + ((u - x) * d) / len, z + ((v - z) * d) / len]),
        13,
        0,
        Math.PI * 2,
      );
      c.fillStyle = "#ffb64f";
      c.fill();
      break;
    }
    d -= len;
  }
}
function briefing() {
  cancelAnimationFrame(scheduled);
  painted = "";
  paused = true;
  ctx?.suspend();
  el("brief").hidden = false;
  chart();
  text("title", r.done || "Service paused");
  text(
    "summary",
    clock(r.elapsed) +
      " elapsed · " +
      dist(r.s) +
      " driven · " +
      Math.ceil(r.over) +
      " s above limit",
  );
  text(
    "help",
    r.done
      ? "Emergency applications: " +
          r.emergencies +
          ". " +
          (r.stop === 2 && r.done === "Service complete"
            ? "All stations served. Try for a smoother stop and less time above the limit."
            : "Start braking earlier. Use B2 near the indicated braking point, then B1 to ease into the platform.")
      : "Next call · " + r.target[0] + " · " + dist(r.left),
  );
  text("start", r.done ? "Drive again" : "Resume driving");
  el("again").hidden = !!r.done;
  itinerary();
}
function itinerary() {
  el("itinerary").innerHTML = stations
    .map(
      ([name, s, no], i) =>
        '<div class="row"><b>' +
        name +
        "</b><span>" +
        (r.errors[i] != null
          ? i
            ? r.errors[i].toFixed(1) + " m error"
            : "Boarded"
          : "P" + no + "　" + (s ? dist(s) : "Origin")) +
        "</span></div>",
    )
    .join("");
}
itinerary();
el("again").onclick = () => {
  r = new Run();
  start();
};
function start() {
  if (!draw) return;
  if (r.done) r = new Run();
  el("brief").hidden = true;
  paused = false;
  audio();
  previous = performance.now();
  frame(previous);
}
el("start").onclick = start;
el("pause").onclick = briefing;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !paused) briefing();
});
for (const [id, f] of Object.entries({
  power: () => r.set(r.notch + 1),
  brake: () => r.set(r.notch - 1),
  coast: () => r.set(0),
  emergency: () => r.set(-4),
  door: () => {
    let before = r.doors;
    r.door();
    if (before !== r.doors) chime(822, r.doors === "closing" ? 6 : 1);
  },
}))
  el(id).onclick = f;
onkeydown = (e) => {
  if (e.repeat) return;
  if (e.code === "Escape") {
    paused ? start() : briefing();
    return;
  }
  if (paused) return;
  const key = {
    KeyW: "power",
    ArrowUp: "power",
    KeyS: "brake",
    ArrowDown: "brake",
    KeyD: "door",
    KeyC: "coast",
    Space: "emergency",
  }[e.code];
  if (key) {
    e.preventDefault();
    el(key).click();
  }
};
el("ticks").innerHTML = "<i></i>".repeat(9);
for (let i = 0; i <= 80; i += 2) {
  const angle = -135 + (i * 270) / 80;
  el("dial").innerHTML +=
    '<g transform="rotate(' +
    angle +
    ')"><path stroke="#c0d3d8" stroke-width="2" d="M0 -90v' +
    (i % 10 ? 6 : 12) +
    '"/>' +
    (i % 10
      ? ""
      : '<text y="-62" fill="white" text-anchor="middle" font-size="13" transform="rotate(' +
        -angle +
        ' 0 -66)">' +
        i +
        "</text>") +
    "</g>";
}
el("dial").innerHTML +=
  '<path id="needle" d="M-3 -49L0 -92L3 -49Z" fill="#ff8a49"/>';
let shown = -1;
function update() {
  el("archive").hidden = r.doors === "closed";
  if (r.doors !== "closed" && shown !== r.stop) {
    shown = r.stop;
    el("platform").src = "./station" + shown + ".webp";
    text(
      "caption",
      r.target[0] +
        " · Archive photo · " +
        ["Sunil060902", "Bryn Holmes", "Les Chatfield"][shown],
    );
  }
  const v = r.v / mph,
    slow = r.warning,
    d = r.left,
    doors = r.doors,
    board = doors === "boarding",
    closing = doors === "closing",
    at = r.docked && r.v === 0;
  const over = v > r.limit + 0.34,
    braking = r.brakeAt >= d && r.v > 0;
  text("clock", clock(r.elapsed));
  text("speed", v < 5 ? v.toFixed(1) : String(Math.round(v)));
  el("speed").classList.toggle("alert", over);
  el("needle").setAttribute(
    "transform",
    "rotate(" + (-135 + (Math.min(v, 80) * 270) / 80) + ")",
  );
  text("limit", String(r.limit));
  text("lineSpeed", r.limit + " mph");
  el("lineSpeed").classList.toggle("alert", over);
  text("station", r.target[0]);
  text("next", at ? "PLATFORM " + r.target[2] : "NEXT STOP");
  text("distance", d < 0 ? dist(-d) + " past" : dist(d));
  text(
    "notch",
    r.notch === -4
      ? "EMG"
      : r.notch < 0
        ? "B" + -r.notch
        : r.notch
          ? "P" + r.notch
          : "N",
  );
  const locked = doors !== "closed" || !r.stop;
  for (const id of ["power", "coast"]) el(id).disabled = locked;
  el("brake").disabled = doors !== "closed" || r.notch <= -4;
  el("power").disabled ||= r.notch >= 4;
  text(
    "door",
    doors === "closed"
      ? "Open doors"
      : board || closing
        ? Math.ceil(r.timer) + " s"
        : "Close doors",
  );
  el("door").disabled = !(
    at &&
    r.secure &&
    (doors === "closed" || doors === "ready")
  );
  [...el("ticks").children].forEach(
    (t, i) =>
      (t.style.background =
        i === 4 + r.notch
          ? i === 4
            ? "#fff"
            : i < 4
              ? "#ff9d56"
              : "#77dcbc"
          : ""),
  );
  const warn =
    slow && slow[0] - r.s < r.brakeAt - (slow[1] * mph) ** 2 / 1.22 + 24;
  text(
    "instruction",
    board
      ? (r.stop === 2 ? "Alighting" : "Boarding") +
          " · " +
          Math.ceil(r.timer) +
          " s"
      : closing
        ? "Doors closing"
        : doors === "ready"
          ? "Close doors"
          : at
            ? r.secure
              ? "Open left doors"
              : "Apply brake to release doors"
            : over
              ? "Overspeed · brake"
              : warn
                ? "Reduce to " + slow[1] + " mph"
                : braking
                  ? "Brake for station"
                  : slow
                    ? slow[1] + " mph in " + dist(slow[0] - r.s)
                    : !r.v
                      ? "Apply power"
                      : r.notch > 0
                        ? "Power applied"
                        : r.notch
                          ? "Braking"
                          : "Coasting",
  );
  el("instruction").classList.toggle("alert", over || braking || !!warn);
  text(
    "extra",
    doors !== "closed"
      ? "Traction interlocked"
      : at
        ? "Stop tolerance ±8 m"
        : slow
          ? "Restriction in " + dist(slow[0] - r.s)
          : "B2 stop estimate " + dist(r.brakeAt),
  );
  el("bar").firstElementChild.style.width =
    (board
      ? 1 - r.timer / r.target[3]
      : Math.min(
          1,
          Math.max(
            0,
            1 - d / Math.max(1, r.target[1] - (stations[r.stop - 1]?.[1] || 0)),
          ),
        )) *
      100 +
    "%";
  if (ctx) {
    const t = ctx.currentTime;
    hum.frequency.setTargetAtTime(52 + r.v * 14, t, 0.1);
    motor.gain.setTargetAtTime(r.notch > 0 ? 0.085 : 0.013, t, 0.2);
    roll.gain.setTargetAtTime(r.v * 0.014 + (r.a < -0.2 ? 0.038 : 0), t, 0.12);
  }
}
let previous = 0,
  painted = "";
addEventListener("resize", () => (painted = ""));
function frame(now) {
  if (paused) return;
  let dt = Math.min(0.25, (now - previous) / 1000);
  previous = now;
  const before = r.doors;
  while (dt > 0) {
    const h = Math.min(1 / 60, dt);
    r.step(h);
    dt -= h;
  }
  if (r.doors === "ready" && before !== r.doors) chime(645, 2);
  const pose = [r.s, r.stop, r.doors, Math.floor(r.timer * 12)].join("-");
  if (pose !== painted) {
    draw(r);
    painted = pose;
  }
  update();
  if (r.done) briefing();
  else scheduled = requestAnimationFrame(frame);
}
async function init() {
  const route = fetch("./route.json").then((res) => res.json());
  await Promise.all(
    [
      "roof_slates_02",
      "brown_brick_02",
      "concrete_tile_facade",
      "leafy_grass",
      "london",
      "skyp",
      "gravel",
      "red_brick_03",
      "concrete_wall_004",
    ].map(async (key) => {
      const img = new Image();
      img.src = "./" + key + ".webp";
      await img.decode();
      images[key] = img;
    }),
  );
  data = await route;
  chart();
  draw = world(data, images, el("view"));
  draw(r);
  text("start", "Enter cab　→");
  el("start").disabled = false;
}
init().catch((e) => {
  console.error(e);
  text("start", "Could not load route · check WebGL and reload");
});
