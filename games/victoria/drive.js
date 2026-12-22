export const stations = [
  ["Peckham Rye", 0, 3, 18],
  ["Denmark Hill", 1410, 3, 24],
  ["London Victoria", 8212, 6, 20],
];
export const limits = [
  [0, 25],
  [228, 60],
  [2011, 45],
  [2888, 20],
  [3216, 45],
  [6329, 35],
  [6766, 40],
  [7090, 30],
  [7698, 15],
  [8090, 10],
];
export const mph = 0.44704;
export class Run {
  s = 0;
  v = 0;
  a = 0;
  notch = -2;
  stop = 0;
  doors = "closed";
  timer = 0;
  elapsed = 0;
  over = 0;
  errors = [];
  emergencies = 0;
  done = "";
  get target() {
    return stations[this.stop];
  }
  get left() {
    return this.target[1] - this.s;
  }
  get limit() {
    return limits.filter(([s]) => s <= this.s).at(-1)[1];
  }
  get secure() {
    return !this.v && this.notch <= -1;
  }
  get docked() {
    return Math.abs(this.left) <= 8;
  }
  get brakeAt() {
    return this.v * 1.6 + this.v ** 2 / 1.22;
  }
  get warning() {
    const slow = limits.find(([s, m]) => s > this.s && m < this.limit);
    if (
      slow &&
      slow[0] - this.s < this.left &&
      slow[0] - this.s <
        Math.max(
          150,
          this.v * 2 + (this.v ** 2 - (slow[1] * mph) ** 2) / 1.22 + 120,
        )
    )
      return slow;
  }
  set(k) {
    if (this.done || this.doors !== "closed" || (!this.stop && k > -1)) return;
    if (k === -4 && this.notch !== -4) this.emergencies++;
    this.notch = Math.max(-4, Math.min(4, k));
  }
  door() {
    if (!this.docked || !this.secure || this.done) return;
    if (this.doors === "closed") {
      this.doors = "boarding";
      this.timer = this.target[3];
      this.errors.push(Math.abs(this.left));
    } else if (this.doors === "ready") {
      this.doors = "closing";
      this.timer = 3;
    }
  }
  step(dt) {
    if (this.done) return;
    this.elapsed += dt;
    if (this.timer > 0) {
      this.timer = Math.max(0, this.timer - dt);
      if (!this.timer) {
        if (this.doors === "boarding") this.doors = "ready";
        else {
          this.doors = "closed";
          if (this.stop === 2) {
            this.done = "Service complete";
            return;
          }
          this.stop++;
        }
      }
    }
    // Four-car electric unit, SI units. Force and power limits, Davis resistance, blended braking.
    const mass = 168000;
    const tractive =
      (Math.min(142000, 1500000 / Math.max(1, this.v)) *
        Math.max(0, this.notch)) /
      4;
    const drag = 2350 + 85 * this.v + 6.5 * this.v ** 2;
    const brake = [0, 0.34, 0.67, 0.98, 1.24][Math.max(0, -this.notch)];
    const demand = (tractive - drag) / mass - brake;
    const rate = this.notch === -4 ? 1.7 : 0.58;
    this.a += Math.max(-rate * dt, Math.min(rate * dt, demand - this.a));
    const v = Math.max(0, this.v + this.a * dt);
    this.s += ((this.v + v) * dt) / 2;
    this.v = v;
    if (!v) this.a = 0;
    if (v > this.limit * mph + 0.15) this.over += dt;
    if (this.left < -8)
      this.done =
        this.stop === 2 ? "Buffer stop overrun" : "Missed Denmark Hill";
  }
}
