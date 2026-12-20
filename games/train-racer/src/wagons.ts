import {
  Body,
  Box,
  Plane,
  PointToPointConstraint,
  Vec3,
  World,
} from "cannon-es";
import { config, rail, type Race } from "./race";

export const centre = 2;
const up = new Vec3(0, 1, 0);
export class Wagons {
  world = new World({ gravity: new Vec3(0, -config.gravity, 0) });
  loco = new Body({
    type: Body.KINEMATIC,
    shape: new Box(new Vec3(1.35, 1.9, 2.75)),
  });
  coaches: Body[] = [];
  elapsed = 0;
  impact = 0;
  constructor(
    r: Race,
    readonly crash: boolean,
  ) {
    const floor = new Body({ shape: new Plane() });
    floor.quaternion.setFromAxisAngle(new Vec3(1, 0, 0), -Math.PI / 2);
    this.world.defaultContactMaterial.friction = 0.06;
    this.world.defaultContactMaterial.restitution = 0.1;
    this.world.addBody(floor);
    this.world.addBody(this.loco);
    const start = rail(r.s);
    this.loco.position.set(start.x, centre, start.z);
    this.loco.quaternion.setFromAxisAngle(up, -start.a);
    const speed = r.v;
    let previous = this.loco;
    for (const i of [1, 2]) {
      const p = rail(r.s - i * 7.4);
      const body = new Body({
        mass: 12,
        shape: new Box(new Vec3(1.52, centre, 2.78)),
        angularDamping: crash ? 0.32 : 0.995,
        linearDamping: 0.06,
      });
      body.position.set(p.x, centre, p.z);
      body.quaternion.setFromAxisAngle(up, -p.a);
      // Preserve rolling momentum. Only the couplings transmit the engine's lift.
      body.velocity.set(Math.sin(p.a) * speed, 0, -Math.cos(p.a) * speed);
      body.addEventListener(
        "collide",
        (event: { contact: { getImpactVelocityAlongNormal(): number } }) => {
          this.impact = Math.max(
            this.impact,
            Math.abs(event.contact.getImpactVelocityAlongNormal()),
          );
        },
      );
      this.world.addBody(body);
      const joint = new PointToPointConstraint(
        previous,
        new Vec3(0, 0, 3.7),
        body,
        new Vec3(0, 0, -3.7),
      );
      this.world.addConstraint(joint);
      previous = body;
      this.coaches.push(body);
    }
  }
  step(r: Race) {
    const { p } = r,
      b = this.loco;
    this.impact = 0;
    b.velocity.set(
      p.x - b.position.x,
      p.y + centre - b.position.y,
      p.z - b.position.z,
    );
    b.velocity.scale(1 / config.dt, b.velocity);
    b.quaternion.setFromAxisAngle(up, -p.a);
    // Rail grip fades from front to rear as the engine pulls the train clear.
    this.elapsed += config.dt;
    this.coaches.forEach((coach, i) => {
      const hold = Math.max(0, 1 - this.elapsed / (0.12 + i * 0.22));
      coach.force.y -= coach.mass * hold * 65;
    });
    this.world.step(config.dt);
  }
}
