# Kelly’s Arcade

One family arcade, one folder per game. Start with **Alpine Express**, a keyboard time trial through the mountains.

Hold W to start. Brake with S before the sharp bend. Space jumps. Steer with A and D off the rails and line up with the track to snap back on. Pass all four stations in order and cross the finish line. Backspace returns you to the last station with the clock running. R resets the lap. Esc returns to the menu. H blows the whistle. M or the sound button toggles audio.

On the rails, alternate left and right about once a second with A and D, the arrow keys or the touch arrows. When the meter says TWO WHEELS, hold that side and keep accelerating for extra thrust and a top speed of 360 km/h. Level out to ease back towards 300 km/h. Lean towards the green end of the meter as a bend approaches. A full inward lean raises safe corner speed by 20%. Leaning out can cut it by 35%. Switch sides for the second half of an S-bend. Keep switching on a straight for a short jump. The finish screen shows your top speed for the lap.

Off the rails, watch the trunks. Pale, thin saplings bounce you back up to 40% faster. Aim between two to chain boosts up to 450 km/h. Wider trunks absorb more speed. The thickest stop you completely. Hold S or Brake to reverse away after a head-on hit.

## Build together

With Node 24 installed, run `npm ci` and `npm run dev` in the repo. Open the local URL printed by Vite.

Take turns as designer and test driver. Make one prediction, change one thing, race again, then swap jobs.

1. In [race.ts](games/train-racer/src/race.ts), change paint to 0x8338ec. Which parts of the train turn purple?
2. Change jump from 10 to 13. Can you still land on the track? Try the same jump on a bend.
3. Ask Codex together, “Show us where the wheels are made. Help us add a gold star to the locomotive, and explain how to move it.”

When you add a game, create a new folder in games, add a link in index.html and include its build in the build script. Keep names and personal details out of public files.

## Checks and hosting

Run `npm run typecheck`, `npm test` and `npm run build`. The output in dist includes the arcade homepage and a self-contained games/train-racer/index.html. The optional smoke.mjs runs against that build using Linux Chromium.

Select GitHub Actions in Settings → Pages. Push main or run the Arcade workflow manually. No custom domain is required.

## Alpine Adventure

Choose course 02 on the title screen or open [Alpine Adventure](https://jackkelly.github.io/kellys-arcade/games/train-racer/?course=adventure). Records and ghost runs stay separate for each course.

Build speed on the climb. Press Space as the yellow strips on the viaduct reach your locomotive. Missing the jump returns you to gate one while the clock keeps running. After the tunnel, look for the teal flags on the descent. Hop into the marked corridor and steer towards the far end to skip the hairpin.

On the map, the red arrow is your train, the gold dot is the next gate and the cyan dot is your personal best.

## Family races

Open **Family leaderboard** on the title screen. Enter a nickname and choose **Add driver**. Finish a lap to save the time, splits and ghost. Switch drivers, select the previous racer under **Race against**, then choose **Done**. The clock and checkpoint splits now compare your run with the selected ghost. Your own best is tracked separately.

Drivers are shared across courses. Each course has its own rankings and ghosts. Old solo laps belong to Player 1. Use the same browser profile, device and site address for family races. No scores or nicknames are uploaded. Clearing site data removes the local records.

## Playing on a phone

Tap Race and hold Go with your right thumb. Tap Hop with your left thumb while keeping Go pressed. Use the arrows to steer off the rails. Brake takes priority over Go and reverses the train if held after stopping. Recover returns to the last checkpoint. Restart begins a fresh lap.

Portrait and landscape both work. Records stay in the browser on each device.
