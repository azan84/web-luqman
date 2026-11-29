# Turbo Race — design & UI brief (for Codex)

Add a **racing bonus mode** to Math Journey. You are again the graphic designer + front-end builder.
The race rules and questions are already in `engine.js` (orchestrator-owned; **do not change engine.js**;
report engine issues in `CODEX_NOTES.md`). Keep the existing look (Fredoka/Nunito, mint/paper/gold palette,
rounded chunky UI) so it feels like part of the same game, but make the race itself exciting and juicy.

## Files
- New `race.js` — the whole race mode (canvas game + its screens). Expose `window.MJRace = { open(worldId, helpers) }`
  or similar; keep it self-contained.
- Edit `game.js` only to add entry points and to hand control to/from race.js (keep changes small).
- Add race styles to `style.css` (append a clearly commented `/* Turbo Race */` section; readable, not minified).
- `index.html`: add `<script src="race.js" defer>` after game.js (keep the `?v=` cache-bust pattern; the
  orchestrator will refresh the hashes).
- Append a "Turbo Race" section to `CODEX_NOTES.md`.

## Engine API (window.MJ)
- `MJ.RACE` → `{gates:10, lanes:3, vehicles:[{id,name,emoji}], bonuses:{turbo,shield,magnet}, medals:[...], coinPerGate:2}`.
  `bonuses.shield.streak = 3`, `bonuses.magnet.streak = 5`; each bonus has `name, icon, text`.
- `MJ.raceUnlocked(p, worldId)` → bool (world's level 1 has a star).
- `MJ.raceLevel(p, worldId)` → difficulty level to use.
- `MJ.buildRace(worldId, level)` → `{total, gates:[{prompt, visual, answer, lanes:[3 strings], correctLane, explain}]}`.
  `visual` is null or one of `clock` / `pie` / `numberline` (same shapes as the main game — reuse the same drawing
  style; you may move the SVG helpers from game.js somewhere shared).
- `MJ.recordRace(p, worldId, correct, total, timeSec, coinsCollected)` → `{medal, coinsEarned, newBestTime, newBestMedal}`;
  it saves progress. `p.race.best[worldId]` = `{time, medal, correct}`; `p.race.vehicle` = 'car' | 'bike'.

## Entry points
- World screen: a big, eye-catching **"🏁 Turbo Race"** card/button under the level trail. Locked (with a friendly
  "Earn a star on level 1 to unlock") when `!MJ.raceUnlocked`. Show best medal/time if any.
- Map header (or map banner): optional small "🏁" shortcut is nice-to-have, not required.

## Race flow
1. **Garage screen**: pick vehicle (car or bike — draw both yourself, original art, not emoji in the race itself),
   see the three bonuses explained with icons (Turbo Boost, Star Shield, Coin Magnet), controls help, best record.
   Button "Start engines!". Save `p.race.vehicle` with `MJ.saveProgress(p)`.
2. **Countdown** 3-2-1-GO with traffic lights.
3. **Racing** (canvas, `requestAnimationFrame`, devicePixelRatio aware):
   - Pseudo-3D road in perspective with 3 lanes, lane markings scrolling, roadside scenery themed by the world
     (use `world.color`; e.g. flowers for meadow, palms for beach, pines, snowy peaks, cacti, waterfall mist,
     clock-tower houses, stars). Parallax sky/hills. Speed lines when boosting.
   - The current question is shown in a clear HUD panel at the top (large readable text, plus the small visual if
     `gate.visual` — can be an HTML overlay above the canvas). **The question appears well before the gate** and the
     gate approaches slowly enough for a 6-year-old to read: base approach time ≈ 7–9 s per gate on levels 1–2,
     ≈ 6 s on 3–4. No hard time pressure beyond that.
   - An **answer gate** (three arches/banners spanning the lanes, one answer per lane, big text) scales up as it
     approaches. The player steers left/right between lanes; when the gate reaches the vehicle, the lane it is in is
     the chosen answer.
   - **Correct** → Turbo Boost (speed burst, flame trail, whoosh), "+2 🪙" coin pop, happy chime, streak +1.
     At streak 3 → Star Shield activates (glowing bubble around vehicle; the next wrong gate does not slow you and
     uses up the shield). At streak 5 → Coin Magnet (coins doubled for right gates; lasts until a wrong gate).
     Show bonus banners when gained.
   - **Wrong** → gentle wobble + short slowdown (unless shielded), streak resets, show the right answer and
     `gate.explain` briefly in the HUD (non-scary, encouraging). Never game-over; always finish all 10 gates.
   - HUD: gate i/10, timer, coins, streak flame, active bonus icons, pause button.
   - Controls: ←/→ and A/D keys; swipe left/right on the canvas; tap left/right half of the road; plus two large
     on-screen ◀ ▶ buttons (≥64px) for touch. Lane changes animate smoothly (not teleport).
   - Pause (button + Escape/P) with Resume / Quit (quit returns to world screen, nothing saved). Auto-pause when the
     tab is hidden.
4. **Finish line** → results screen: medal (🥇/🥈/🥉/🏁 finisher ribbon) from `MJ.recordRace`, correct count,
   time, coins earned (tick-up), "New best!" badges, confetti. Buttons: Race again, Back to world.

## Juice & accessibility
- WebAudio-synth engine hum (quiet, pitch follows speed), boost whoosh, coin ding, gate pass, countdown beeps,
  finish fanfare — all obey `p.sound`.
- `prefers-reduced-motion`: no screen shake/speed lines, gentler scenery motion, keep feedback.
- `aria-live` announcements for each new question, the lane you are in ("Lane 2: 18"), result of each gate.
  Keyboard players can also press 1/2/3 to jump to a lane.
- Works at 360px wide (portrait phone) up to desktop; canvas resizes; no horizontal scroll; pause on blur.
- No console errors; no external libraries; all art drawn by you.
- Make it the most fun screen in the game.
