import { samples, gates, type Pose } from "./race";
import { peckham, adventure, gap } from "./course";
export const map = document.createElement("canvas");
map.id = "map";
map.width = 260;
map.height = 310;
document.body.append(map);
const ctx = map.getContext("2d")!;
const scale = peckham ? 0.36 : adventure ? 0.23 : 0.66;
function xy(p: Pose): [number, number] {
  return [
    130 + (p.x - (peckham ? -140 : adventure ? 325 : 128)) * scale,
    155 + (p.z + (peckham ? 130 : adventure ? 58 : 10)) * scale,
  ];
}
const line = new Path2D();
for (const p of samples) line.lineTo(...xy(p));
line.closePath();
export function updateMap(player: Pose, cp: number, replay?: Pose) {
  ctx.clearRect(0, 0, 260, 310);
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#e5eff4";
  ctx.stroke(line);
  if (adventure) {
    ctx.strokeStyle = "#49edd7";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(206, 95);
    ctx.lineTo(206, 212);
    ctx.stroke();
    ctx.setLineDash([]);
    // Offset the label so the train arrow stays visible over the gap.
    const [x, y] = xy(samples[gap]);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#ffcb40";
    ctx.strokeStyle = "#082538";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(26, -18, 82, 36, 7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(29, -16);
    ctx.lineTo(29, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#082538";
    ctx.font = "900 24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("JUMP", 67, 8);
    ctx.restore();
  }
  function dot(p: Pose, r: number, color: string) {
    ctx.beginPath();
    ctx.arc(...xy(p), r, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "#0a283e";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  gates.forEach((g, i) =>
    dot(
      g,
      i === cp ? 11 : 7,
      i === cp ? "#ffbf32" : i < cp ? "#68da89" : "white",
    ),
  );
  if (replay) dot(replay, 10, "cyan");
  ctx.save();
  ctx.translate(...xy(player));
  ctx.rotate(player.a);
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(-11, 12);
  ctx.lineTo(0, 8);
  ctx.lineTo(11, 12);
  ctx.closePath();
  ctx.fillStyle = "#ff4b27";
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.stroke();
  ctx.restore();
}
