# Turbo Race audit (Muse) — 2026-11-29

Scope: `RACE_BRIEF.md`, `race.js` (whole), `engine.js` race section (RACE / raceUnlocked / raceLevel / buildRace / scoreRace / recordRace / `p.race` validation in `loadProgress`), `game.js` raceEntry/openRace, `style.css` “Turbo Race” section. No other files changed. All findings verified against the code; engine sweeps re-ran under node (results quoted).

## Verified passes (no finding)

- Lane is read at the right moment: `pass()` (`race.js:130`) scores `s.lane` (the discrete target), set synchronously by pointer/key/steer events and consumed on the next `frame()` once `s.gateTime >= s.duration` (`race.js:184`). A last-instant tap lands before the next frame, so it counts for the gate it precedes. Visual `s.x` is only a lerp (`race.js:190`) and is never scored — correct.
- Streak/shield/magnet match the brief: `streak+1` on correct; shield at `=== 3`, magnet at `=== 5` (`race.js:135-136`); both cleared on a wrong gate and the shield absorbs the slowdown (`race.js:142-144`). Coins use `coinPerGate * (magnet ? 2 : 1)` (`race.js:137`), capped in `recordRace` at `total * coinPerGate * 2 = 40` plus the one-time +15 first-gold bonus (`engine.js:530-537`). Node check: perfect 10/10 → 35 coins (20 gates + 15 bonus); capped input 999 → 55. Medal is accuracy-only (`engine.js:519-523`).
- `recordRace` is called exactly once per race: `s.recorded` guard in `finishResults` (`race.js:156`), and the main `frame()` loop returns without rescheduling once results are shown (`race.js:186`).
- Quit saves nothing (except the explicitly-intended vehicle pick): coins live only in local `s.coins`; `p.coins`/`p.race.best` change only inside `recordRace` (`engine.js:538-539`). `leave()` → `cleanup()` + `back()` never records (`race.js:52`).
- `buildRace` sweep (8 worlds × levels 1–4 × 30 seeds, node): always 10 gates, always 3 distinct lanes, exactly one lane equals `answer`, `correctLane === lanes.indexOf(answer)`, prompts ≤ 90 chars, visuals only `clock`/`pie`/`numberline`. No `How many … count?` prompt ships without its picture (`engine.js:502-505`); the `pie2` compare gate degrades to a text comparison, still readable.
- Escaping: `esc()` on prompts/lanes/messages/names/vehicle/bonus text (`race.js:106-108,149`, `game.js:83-87`); banner/lane use `textContent`; `best` values rendered in `game.js:86`/`race.js:48` are validated in `loadProgress` (medal allow-list, `time > 0`, `correct` floored — `engine.js:413-420`), so stored-data injection has no sink.
- Listeners/timers: per-`open()` `AbortController` covers app-click, keydown, resize, blur, visibilitychange (`race.js:253-275`); `cleanup()` cancels `raf` and closes the `AudioContext` (`race.js:50`); `open()` disposes the previous session first (`race.js:38`).

## Major

### M1 — Double Start runs two race loops at 2× speed — `race.js:87-99`
`start()` never cancels the existing `raf` before `raf = requestAnimationFrame(frame)`. Two rapid activations of `data-race="start"` (double-click / double-tap / keyboard repeat) start two `frame()` loops sharing the same closure `s`, so `s.elapsed`, `s.gateTime`, `s.countdown`, and `s.distance` advance twice per tick and gates resolve early.
Fix: first line of `start()`: `cancelAnimationFrame(raf);` (and/or disable the Start button on first activation).

### M2 — Steering input silently dropped during feedback and countdown — `race.js:94-95,117-121,266-272`
`steer()` returns early when `s.feedback` is truthy, and pointer/key handlers return early unless `phase === 'racing'`. Consequences: (a) for the full 2.2 s (correct) / 4.5 s (wrong) feedback window the next lane cannot be pre-selected — arrows, taps, swipes, and 1/2/3 do nothing with no message; (b) during the 3.8 s countdown all steering is ignored, so an early orienting input is lost. The scored gate itself is unaffected, but a child mashing the controls during the explanation sees a dead game.
Fix: in `steer()`, allow lane changes while `s.feedback > 0` (update `s.lane`, `laneLabel()`, announce; the scored gate already passed) and while `phase === 'countdown'` (pre-select the opening lane).

## Minor

### m1 — “Race again” drops back to the garage — `race.js:259`, brief §4
`case 'again': garage()` forces vehicle re-pick + “Start engines!” before the next race. The brief’s results buttons (“Race again, Back to world”) read as restart vs exit.
Fix: `case 'again': start()` (garage stays reachable via Back/world screen).

### m2 — Youngest racers never get level 1–2 questions — `engine.js:489-493,500`
`raceLevel()` returns the highest *unlocked* level (fresh unlock → 2; verified under node), and `buildRace` floors `counting` to level 3. So a 5–6-year-old’s first race is level-3 questions at the 8.5 s approach — the brief’s “≈ 7–9 s on levels 1–2” pacing never applies to them. Engine-owned; flagging for the orchestrator.
Fix: document as intentional, or start `raceLevel()` at the highest *completed* level (min 1) and drop the counting floor to 2.

### m3 — Every replay pays full gate coins again — `engine.js:527-541`
Verified under node: finishing 10/10 for 20 coins, then repeating slower with the same medal, pays 20 again (55 total). The main-game `recordResult` pays only on a new best (`engine.js:447`); the race economy has no such gate, so coins farm without bound (cap is per-race, not per-improvement).
Fix (if unintended): pay gate coins only when `newBestMedal || newBestTime`, or pay a reduced repeat reward; otherwise note “replays always pay” in the brief.

### m4 — `loadProgress` keeps a medal entry with `correct: 0` when `correct` is missing — `engine.js:416-420`
Verified under node: stored `best.counting = {time: 50, medal: 'gold'}` (no `correct`) repairs to `{time: 50, medal: 'gold', correct: 0}`, so `game.js:86` renders “🥇 Best: 0/10”. From corrupt/hand-edited storage only, but the repair invents data.
Fix: delete the entry unless `correct` is a finite number ≥ 0 (require the field like `time`/`medal`).

### m5 — Paused loop still schedules a `requestAnimationFrame` every tick — `race.js:187-193`
When `phase === 'paused'`, `frame()` skips all simulation/draw but still re-schedules itself, spinning for the whole pause (battery/animation bookkeeping on phones).
Fix: `if (phase === 'paused') { last = now; return; }` before the final schedule, and re-arm (`last = performance.now(); raf = requestAnimationFrame(frame)`) in `resume()`.

### m6 — Helper text below comfortable reading size on 360 px phones — `style.css:59,75,119`
`.race-help` 12 px, `.race-stats` 12 px on ≤ 600 px, `.race-answer-map small` 10 px. The question itself is fine (`clamp(21px, …)`), but the controls help a 5-year-old (or parent) reads at a glance is the smallest text in the flow.
Fix: bump `.race-help` to ≥ 14 px (and `.race-stats` mobile to 13–14 px).

### m7 — `setPointerCapture` unguarded — `race.js:94`
If the pointer is already released, `canvas.setPointerCapture(e.pointerId)` can throw and break the `pointerdown` handler path.
Fix: wrap in `try { … } catch (_) {}`.

## Note (not a finding)
- Gate 5 (the streak-5 gate) itself earns doubled coins because `s.magnet` is set before the coin computation (`race.js:135-137`). The brief is ambiguous (“coins doubled for right gates” once the magnet activates); current behavior is defensible either way, so not reported as a bug.
