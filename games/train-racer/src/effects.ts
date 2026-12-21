import { crashSound } from "./crash";
import * as T from "three";
import { cars, scene } from "./world";

// One shared noise sample supplies the steam, rail impacts and whistle breath.
class Engine {
  ctx = new AudioContext();
  wind = this.ctx.createGain();
  air = this.ctx.createBiquadFilter();
  master = this.ctx.createGain();
  noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
  echo = this.ctx.createGain();
  constructor() {
    const delay = this.ctx.createDelay();
    delay.delayTime.value = 0.17;
    this.echo.gain.value = 0;
    this.master.connect(delay).connect(this.echo).connect(this.ctx.destination);

    this.master.connect(this.ctx.destination);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // Filter a continuous noise loop so acceleration never retriggers the rush.
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    this.air.type = "lowpass";
    this.air.Q.value = -4;
    this.wind.gain.value = 0;
    source.connect(this.air).connect(this.wind).connect(this.master);
    source.start();
  }
  rush(strength: number) {
    const t = this.ctx.currentTime;
    this.air.frequency.setTargetAtTime(380 + 1700 * strength, t, 0.14);
    this.wind.gain.setTargetAtTime(0.44 * strength, t, 0.12);
  }
  pulse(
    hz: number,
    end: number,
    volume: number,
    duration: number,
    noise = false,
    delay = 0,
    attack = 0.006,
  ) {
    const c = this.ctx,
      t = c.currentTime + delay,
      g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    g.connect(this.master);
    if (noise) {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter();
      source.buffer = this.noise;
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(hz, t);
      filter.frequency.linearRampToValueAtTime(end, t + duration);
      source.connect(filter).connect(g);
      source.start(t, Math.random() * 0.2);
      source.stop(t + duration);
    } else {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(end, t + duration);
      o.connect(g);
      o.start(t);
      o.stop(t + duration);
    }
  }
  wreck?: AudioBuffer;
  derail() {
    if (!this.wreck) {
      const data = crashSound(this.ctx.sampleRate);
      this.wreck = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
      this.wreck.getChannelData(0).set(data);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = this.wreck;
    source.connect(this.master);
    source.start();
  }
  whistle() {
    for (const f of [392, 493, 589, 787])
      this.pulse(f * 0.96, f * 1.07, 0.085, 1.25, false, 0, 0.28);
    this.pulse(1800, 850, 0.18, 0.7, true, 0, 0.1);
  }
  clunk() {
    this.pulse(155, 47, 0.45, 0.35);
    this.pulse(2700, 420, 0.48, 0.24, true);
    for (const f of [649, 1011, 1593])
      this.pulse(f, f, 0.09, 0.45, false, 0.04);
  }
}
let engine: Engine | undefined,
  muted = false;
const button = document.getElementById("sound")!;
try {
  muted = localStorage.alpineMute === "1";
} catch {}
function update() {
  button.textContent = muted ? "M · SOUND OFF" : "M · SOUND ON";
  if (document.body.classList.contains("mobile"))
    button.textContent = muted ? "Sound off" : "Sound on";
  button.setAttribute("aria-pressed", String(muted));
  if (engine)
    engine.master.gain.setTargetAtTime(
      muted ? 0 : 0.58,
      engine.ctx.currentTime,
      0.012,
    );
}
update();
export function unlock() {
  if (muted || !window.AudioContext) return;
  if (!engine) {
    engine = new Engine();
    update();
  }
  if (engine.ctx.state === "suspended") void engine.ctx.resume();
}
export function toggle() {
  muted = !muted;
  unlock();
  update();
  try {
    localStorage.alpineMute = muted ? "1" : "0";
  } catch {}
}
button.onclick = () => {
  toggle();
  button.blur();
};
export function whistle() {
  if (!muted) engine?.whistle();
}

const puff = new T.IcosahedronGeometry(0.5, 1),
  streak = new T.BoxGeometry(0.12, 0.12, 0.95);
function pool(count: number, steam: boolean) {
  return Array.from({ length: count }, () => {
    const mesh = new T.Mesh(
      steam ? puff : streak,
      new T.MeshBasicMaterial({
        color: steam ? 0xfffef4 : Math.random() < 0.5 ? 0xff660b : 0xffed76,
        transparent: true,
        depthWrite: false,
      }),
    );
    scene.add(mesh);
    mesh.visible = false;
    return { mesh, velocity: new T.Vector3(), life: 0, steam };
  });
}
const clouds = pool(26, true),
  sparks = pool(64, false),
  particles = [...clouds, ...sparks];
let beat = 0,
  joint = 0,
  steamTime = 0,
  scrape = 0;
export function clearEffects() {
  for (const p of particles) {
    p.mesh.visible = false;
    p.life = 0;
  }
  beat = joint = steamTime = scrape = 0;
}
export function derail() {
  if (!muted) engine?.derail();
}
export function impact() {
  if (!muted) engine?.clunk();
}
export function effects(
  dt: number,
  speed: number,
  onRail: boolean,
  stress: number,
) {
  const train = cars[0],
    sound = muted ? undefined : engine;
  const distance = dt * speed;
  beat -= distance;
  joint -= distance;
  steamTime -= dt;
  scrape -= dt;
  if (speed > 1 && beat <= 0) {
    beat = 7;
    sound?.pulse(980 + speed * 6, 260, 0.36, 0.29, true, 0, 0.019);
    sound?.pulse(88, 45, 0.14, 0.18);
  }
  if (onRail && speed > 2 && joint <= 0) {
    joint = 17;
    for (const delay of [0, Math.min(0.17, 3.4 / speed)]) {
      sound?.pulse(290, 83, 0.2, 0.1, false, delay);
      sound?.pulse(3100, 900, 0.23, 0.09, true, delay);
    }
  }
  if (steamTime <= 0) {
    steamTime = 1 / (3 + speed * 0.35);
    const cloud = clouds.find((p) => p.life <= 0);
    if (cloud) {
      cloud.life = 1;
      cloud.mesh.position
        .set(0, 4.3, -2)
        .applyQuaternion(train.quaternion)
        .add(train.position);
      cloud.velocity
        .set(0.8 + Math.random(), 2.6 + Math.random(), -speed * 0.52)
        .applyQuaternion(train.quaternion);
    }
  }
  if (onRail && stress && speed > 5) {
    if (scrape <= 0) {
      // Two close sliding tones beat against a rough, inharmonic upper partial.
      scrape = 0.075;
      const f = 760 + speed * 6 + stress * 115 + Math.random() * 95;
      const gain = stress === 2 ? 0.079 : 0.052;
      sound?.pulse(f, f * 1.19, gain, 0.28, false, 0, 0.035);
      sound?.pulse(f + 27, f * 1.14, gain * 0.8, 0.24, false, 0.012, 0.04);
      sound?.pulse(f * 2.37, f * 2.09, gain * 0.52, 0.2, false, 0, 0.024);
      sound?.pulse(4800, 1300, gain * 3, 0.2, true);
    }
    for (let i = 0; i < Math.ceil(dt * stress * 60); i++) {
      const spark = sparks.find((p) => p.life <= 0);
      if (!spark) break;
      const side = Math.random() < 0.5 ? -1 : 1;
      spark.life = 1;
      spark.mesh.position
        .set(side * 1.4, 0.48, 2)
        .applyQuaternion(train.quaternion)
        .add(train.position);
      spark.velocity
        .set(side * (5 + Math.random() * 7), 3 + Math.random() * 6, 8)
        .applyQuaternion(train.quaternion);
      spark.mesh.quaternion.copy(train.quaternion);
    }
  }
  for (const p of particles) {
    if (p.life <= 0) continue;
    p.life -= dt / (p.steam ? 1.15 : 0.32);
    const m = p.mesh;
    m.visible = p.life > 0;
    m.position.addScaledVector(p.velocity, dt);
    if (p.steam) m.scale.setScalar(0.45 + 2.2 * (1 - p.life));
    else p.velocity.y -= 39 * dt;
    m.material.opacity = Math.max(0, p.life) * (p.steam ? 0.63 : 1.6);
  }
}
export function setEcho(on: boolean) {
  if (engine)
    engine.echo.gain.setTargetAtTime(
      on && !muted ? 0.42 : 0,
      engine.ctx.currentTime,
      0.04,
    );
}

export function wind(strength: number) {
  engine?.rush(strength);
}
