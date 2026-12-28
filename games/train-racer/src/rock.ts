import { smooth } from "./course";

// Angles are relative to the rails. Track banking never counts as a stunt.
const degree = Math.PI / 180;
const balanceAngle = 21 * degree;
const frequency = Math.PI; // radians/sec, one full swing every two seconds
export const edge = 16 * degree;
export const maxLean = 34 * degree;

export class Rock {
  angle = 0;
  private angularSpeed = 0;
  private holding = false;
  height = 0;
  private verticalSpeed = 0;
  private ridingTime = 0;
  scoring = false;

  get points() {
    return Math.floor(this.ridingTime * 100 + 1e-8);
  }

  // A single press peaks just below 10°. Deeper swings progressively
  // reduce safe corner speed, down to 75% at the sustained balance angle.
  get cornerFactor() {
    const gentle = 10 * degree;
    return (
      1 -
      0.25 * smooth((Math.abs(this.angle) - gentle) / (balanceAngle - gentle))
    );
  }

  reset() {
    this.angle = this.angularSpeed = this.height = this.verticalSpeed = 0;
    this.scoring = this.holding = false;
  }

  step(input: number, speed: number, dt: number, gravity: number) {
    const before = this.angle;
    const flying = this.height > 0;
    // Hold the loaded side through the peak to balance. Switching at the
    // peak feeds energy into the return swing instead.
    if (flying || input * before < edge) this.holding = false;
    else if (input * this.angularSpeed <= 0) this.holding = true;

    const target = flying
      ? 0
      : input * (this.holding ? balanceAngle : 5.5 * degree);
    const damping = flying ? 7 : this.holding ? 5 : input ? 0.45 : 2.6;
    const stiffness = flying ? 36 : frequency ** 2;
    this.angularSpeed +=
      ((target - before) * stiffness - damping * this.angularSpeed) * dt;
    this.angle += this.angularSpeed * dt;
    if (Math.abs(this.angle) > maxLean) {
      this.angle = Math.sign(this.angle) * maxLean;
      this.angularSpeed = 0;
    }
    if (
      !input &&
      Math.abs(this.angle) < 0.001 &&
      Math.abs(this.angularSpeed) < 0.003
    ) {
      this.angle = this.angularSpeed = 0;
    }

    // A fast transfer across both rails turns the swing into a short jump.
    // Stay aligned with the track so this can't accidentally switch lines.
    if (
      !flying &&
      before * this.angle <= 0 &&
      input * this.angularSpeed > 1.46
    ) {
      this.verticalSpeed = Math.min(9, 5 * Math.abs(this.angularSpeed));
      this.angularSpeed *= 0.65;
    }
    if (flying || this.verticalSpeed > 0) {
      this.verticalSpeed -= gravity * dt;
      this.height = Math.max(0, this.height + this.verticalSpeed * dt);
      if (!this.height) this.verticalSpeed = 0;
    }
    this.scoring =
      !this.height && Math.abs(this.angle) >= edge && Math.abs(speed) > 1;
    if (this.scoring) this.ridingTime += dt;
  }
}
