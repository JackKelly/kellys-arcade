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
  impact = 0;
  constructor(
    r: Race,
    readonly crash: boolean,
  ) {
    const floor = new Body({ shape: new Plane() });
    floor.quaternion.setFromAxisAngle(new Vec3(1, 0, 0), -Math.PI / 2);
    this.world.defaultContactMaterial.friction = 0.36;
    this.world.defaultContactMaterial.restitution = 0.26;
    this.world.addBody(floor);
    this.world.addBody(this.loco);
    const start = rail(r.s);
    this.loco.position.set(start.x, centre, start.z);
    this.loco.quaternion.setFromAxisAngle(up, -start.a);
    const outside = Math.sign(Math.sin(rail(r.s + 3).a - rail(r.s - 3).a)) || 1;
    let previous = this.loco;
    for (const i of [1, 2]) {
      const p = rail(r.s - i * 7.4);
      const body = new Body({
        mass: 12,
        shape: new Box(new Vec3(1.52, centre, 2.78)),
        angularDamping: 0.32,
        linearDamping: 0.06,
      });
      body.position.set(p.x, centre, p.z);
      body.quaternion.setFromAxisAngle(up, -p.a);
      // A wheel catching the rail kicks the two coaches in opposing directions.
      const kick = crash
        ? outside * (i === 1 ? 1 : -1) * config.speed * 0.31
        : 0;
      body.velocity.set(
        Math.sin(p.a) * (crash ? r.v / config.crashRetention : r.v) +
          Math.cos(p.a) * kick,
        crash ? 6 + i : r.vy,
        -Math.cos(p.a) * (crash ? r.v / config.crashRetention : r.v) +
          Math.sin(p.a) * kick,
      );
      body.angularVelocity.copy(
        body.quaternion.vmult(new Vec3(kick * 0.12, kick * 0.95, kick * 1.25)),
      );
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
      this.world.addConstraint(
        new PointToPointConstraint(
          previous,
          new Vec3(0, 0, 3.7),
          body,
          new Vec3(0, 0, -3.7),
        ),
      );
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
    this.world.step(config.dt);
  }
}
