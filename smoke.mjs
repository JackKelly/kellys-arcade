import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 800, height: 480 } });
p.on("pageerror", console.error);
import fs from "node:fs";
await p.setContent(
  fs.readFileSync("dist/games/train-racer/index.html", "utf8"),
);
await p.waitForTimeout(600);
await p.screenshot({ path: "/tmp/a.jpg" });
await p.keyboard.down("w");
await p.waitForTimeout(1650);
await p.screenshot({ path: "/tmp/b.jpg" });
console.log(await p.innerText("#hud"));
await b.close();
