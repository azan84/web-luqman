# Turbo Race — Audit Report (`AUDIT_RACE_AGY.md`)

Scope audited against `RACE_BRIEF.md`: `race.js`, the Turbo Race section and `loadProgress` race validation in `engine.js`, `raceEntry`/`openRace` in `game.js`, and the `/* Turbo Race */` section of `style.css`. Verified by static inspection plus Node simulations of `engine.js` (160,000 generated gates across all 8 worlds × levels 1–4, `loadProgress`, `recordRace`) and `race.js` lifecycle/DOM/canvas/audio stubs.

**Summary:** 0 critical, 8 major, 5 minor findings. Core race rules (lane read on `s.lane`, shield/magnet streak triggers, single `recordRace` call, quit-without-saving, listener cleanup via `AbortController`, and `innerHTML` escaping) are solid; the main issues are timing/clamping bugs, mobile 360px layout/canvas legibility and clipping, reading time on complex level 3–4 questions, and `recordRace`/`loadProgress` edge cases.

---

## Major Findings

### 1. Unclamped `dt` (and coin tick-up `t`) can go negative on frame 1, flashing `"4"` on countdown, producing `NaN` gate coordinates, or `🪙 +-1`
- **Severity:** Major
- **Location:** `race.js:98`, `race.js:128`, `race.js:161`, `race.js:165`
- **Problem:** `start()` and `resume()` set `last = performance.now()`, and `frame(now)` computes `const dt = Math.min(.05, (now - last) / 1000)` without a `0` floor. In Chromium and Firefox, `requestAnimationFrame` delivers the frame-start vsync timestamp (`document.timeline.currentTime`), which can be slightly earlier than `performance.now()` called inside a click handler or mid-frame. When `now < last`:
  - In `countdown`, `s.countdown` goes negative, `Math.floor(s.countdown)` becomes `-1`, so `#race-countdown strong` displays **`4`** instead of `3` and fires two spurious beeps (`0 -> -1` and `-1 -> 0`).
  - If resumed when `s.gateTime === 0`, `s.gateTime` becomes negative and `Math.pow(s.gateTime / s.duration, 1.65)` (`race.js:240`) evaluates to **`NaN`**, making the gate vanish for that frame; negative `s.elapsed` also formats as `"-1:-1"` in `time()` (`race.js:7`).
  - In `finishResults()`, `tick(now)` (`race.js:161`) has the same missing `0` floor on `(now - begin) / 900`, which can flash **`🪙 +-1`** before counting up.
- **Fix:** Clamp both deltas to `>= 0`:
  - `race.js:165`: `const dt = Math.max(0, Math.min(.05, (now - last) / 1000));`
  - `race.js:161`: `const t = reduced.matches ? 1 : Math.max(0, Math.min(1, (now - begin) / 900));`

### 2. Gate banner text overflows and collides across lanes on 360px phones for the first ~40% of each approach
- **Severity:** Major
- **Location:** `race.js:240-247`
- **Problem:** On a 360px viewport (`#app` has 20px left/right padding and `.race-road` has 3px borders), canvas width is `314px`. At the start of a gate (`z = 0`), lane spacing `laneWidth = W * .055 = 17.3px` and `bannerWidth = 16.1px`; even at `t = 40%` (`z = 0.22`), `bannerWidth` is only `32.5px`. Because line 246 floors font size at `12px` (`Math.max(12, ...)`) and calls `ctx.fillText(answer, x, ...)` without `maxWidth`, 3–5 character answers (`100`, `12/17`, `10:45`, ~21–35px wide) spill outside their banners and overlap neighboring lanes for ~3.4 seconds on level 1–2 (and ~2.5 seconds on level 3–4).
- **Fix:** Remove the `12px` floor when `bannerWidth` is smaller than the text (or start the gate wider/fade banner text in once `bannerWidth` can hold it legibly, since `.race-answer-map` already displays the 3 answers in the HUD), and pass `Math.max(8, bannerWidth - 8)` as the fourth `maxWidth` argument to `ctx.fillText(...)`.

### 3. Clock visuals in the race HUD shrink to 105px (7.9px numerals, sub-pixel minute ticks)
- **Severity:** Major
- **Location:** `style.css:70`, `game.js:110`
- **Problem:** `style.css:70` caps `.race-question .visual svg` at `max-height: 105px`. The shared analogue clock SVG (`game.js:110`) uses `viewBox="0 0 240 240"` with `font-size="18"` numerals and `stroke-width="1"` minute ticks. Scaling `240px` to `105px` (`0.4375×`) renders clock numerals at **7.9px** and minute ticks at **0.44px**. On Clock Tower level 4 (5-minute intervals such as `10:20` / `10:25` / `10:30` with a 6.3s gate timer) and Star Summit elapsed-time clocks, children aged 7–10 cannot reliably read the clock face.
- **Fix:** Increase `.race-question .visual svg` height for clocks (e.g., `max-height: 150px` on mobile, `170px` on desktop) or tighten the clock's outer bezel padding when rendered inside `.race-question` so numerals render at ≥11–12px and minute ticks stay ≥1px.

### 4. Flat 6.3s gate timer is too short for multi-step word problems and elapsed-time clocks at levels 3–4 (especially Star Summit)
- **Severity:** Major
- **Location:** `race.js:90`, `engine.js:300-317`, `engine.js:496-515`
- **Problem:** `race.js:90` sets a fixed `duration: level <= 2 ? 8.5 : 6.3` for every gate regardless of prompt length or cognitive steps. Meanwhile, `GEN.summit` (`engine.js:316`) delegates to `GEN[sub](rng, Math.min(5, level + 1))`, so `buildRace('summit', 4)` injects **Level 5 boss problems** into **54.5%** of gates (verified over 200 seeds), including:
  - 78-character analogue-clock elapsed-time questions (`"The clock shows the start time. What time will it be 1 and a half hours later?"`)
  - 72-character two-step money change problems (`"Mei Ling buys 5 pencils at RM8 each and pays RM50. How much change (RM)?"`)
  - 3-addend mental sums, remainder division, and fraction addition + simplification.
  Similarly, `summit` lv3 (39.3%), `subtraction` lv3 (30.5%), and `multiplication` lv3 (27.0%) include 60–70 character word problems on the same 6.3s timer. Reading 65–78 characters alone takes a 7–10 year old ~3–4s, leaving insufficient time to compute, match a lane, and steer.
- **Fix:** Compute gate duration per gate in `race.js` from the base time plus reading/visual allowance (e.g., `(level <= 2 ? 8.5 : 6.3) + (g.prompt.length > 35 ? Math.min(4, (g.prompt.length - 35) * 0.08) : 0) + (g.visual && g.visual.type === 'clock' ? 2 : 0)`), and/or cap `buildRace` in `engine.js` so `summit` races do not escalate into boss-level 5 multi-step prompts.

### 5. Vehicle, shield, and Turbo Boost flames clip off the bottom of the canvas; 360px phone layout pushes ◀ ▶ buttons below the fold
- **Severity:** Major
- **Location:** `race.js:16`, `race.js:19-33`, `race.js:196`, `race.js:250`; `style.css:61-77`, `style.css:92-93`, `style.css:118-122`
- **Problem:**
  1. **Canvas clipping:** `draw()` places the vehicle center at `bottom = H * .88` (`race.js:196, 250`). In `vehicle()` (`race.js:16-33`), the car body extends to `+53`, bike rear wheel to `+60`, shield bubble to `+76`, and boost flames to `+76..+88` (scaled by `Math.min(.95, W/410)`). On a 360px phone (`H = 270, W = 314, scale = 0.766`), `bottom = 237.6px`, so the car rear (`278px`), bike rear wheel (`284px`), shield (`296px`), and nearly the entire boost flame trail (`259..305px`) clip off the bottom edge. Even on desktop (`H = 440, scale = 0.95`), the shield (`459px`) and boost flames (`471px`) clip past `440px`.
  2. **Mobile vertical overflow:** On a 360×640 portrait phone, `.race-top` (`68px`) + `.race-stats` (`36px`) + `.race-question` (`139px` min, ~`220px` with a visual or word problem) + `.race-road` (`258px` net) + `.race-controls` (`86px`) + `#app` padding (`51px`) totals **638–719px**, pushing the 68px ◀ ▶ touch buttons below the fold when mobile browser chrome is visible (~560–600px).
- **Fix:** Move `bottom` up to `Math.min(H * 0.80, H - 72 * Math.min(.95, W / 410))` (matching the gate arrival `y`) so the vehicle, shield, and boost flames always render in full. On `@media (max-width: 600px)`, tighten `.race-top`, `.race-question` min-height, `.race-controls` top margin, and `#race-canvas` height (`clamp(210px, 34svh, 360px)`) so the HUD, road, and ◀ ▶ buttons fit cleanly in a single mobile viewport.

### 6. `recordRace` compares unrounded `timeSec` against rounded `prev.time` (phantom "New best time!"), ignores `correct` on medal ties, and time display is inconsistent across screens
- **Severity:** Major
- **Location:** `engine.js:527-541`, `engine.js:418`, `game.js:86`, `race.js:7`, `race.js:48`, `race.js:158`
- **Problem:**
  1. `recordRace` checks `timeSec < prev.time` (lines 532, 534) BEFORE rounding `Math.round(timeSec * 10) / 10` (line 535). If `prev.time === 107.0` and the next run finishes in `106.99`, `recordRace` returns `newBestTime: true` while storing the identical `107.0` (verified in Node). Because gate durations are fixed in `race.js`, identical-accuracy replays vary by sub-tenth `rAF` jitter and trigger false "New best time!" badges.
  2. On equal medals (`sc.medal === prev.medal`), `recordRace` only checks `timeSec < prev.time`, never `correct > prev.correct` — so a `10/10` gold in `107.0s` does not replace a `9/10` gold in `105.0s`.
  3. If `timeSec <= 0` or non-finite is passed, `recordRace` saves `time: 0` (or `NaN`), which `loadProgress` (`engine.js:418`) then deletes on the next page load.
  4. `game.js:86` formats the best record as `${best.correct}/10 · ${best.time.toFixed(1)}s` (hardcoding `/10` instead of `MJ.RACE.gates` and showing raw seconds like `107.0s`), whereas `race.js:7, 48, 158` formats `m:ss` floored to whole seconds (`1:47`).
- **Fix:** In `engine.js:recordRace`, compute `var t = Math.max(0.1, Math.round((Number(timeSec) || 0) * 10) / 10);` before comparing `t < prev.time`, and break equal-medal ties on `correct > prev.correct || (correct === prev.correct && t < prev.time)`. In `game.js:86`, use `${MJ.RACE.gates}` and a shared time format consistent with `race.js`.

### 7. `loadProgress()` `p.race` validation mishandles Array `p.race`, `"Infinity"` time strings, and unbounded `correct`
- **Severity:** Major
- **Location:** `engine.js:413-420`
- **Problem:** Verified in Node:
  - Line 413 checks `if (!p.race || typeof p.race !== 'object')` without `Array.isArray(p.race)` (unlike `p.stars` at line 405 and `p.race.best` at line 415). If storage contains `"race": []`, setting `p.race.vehicle` and `p.race.best` attaches named properties to an Array, which `JSON.stringify` drops back to `[]` on every `saveProgress()`, permanently losing race records and vehicle choice.
  - Line 418 checks `!(Number(rb.time) > 0)` without `isFinite(...)`. A string `"Infinity"` passes validation, resulting in `best[rk].time = Infinity` (which renders as `NaN:NaN` in `race.js:48` and `Infinitys` in `game.js:86`, then serializes to `null`).
  - Line 419 does not clamp `rb.correct` to `RACE.gates` (allowing e.g. `999/10`) nor restrict `rk` to valid world IDs.
- **Fix:** Update line 413 to `if (!p.race || typeof p.race !== 'object' || Array.isArray(p.race))`, line 418 to check `!isFinite(Number(rb.time)) || Number(rb.time) <= 0 || !WORLDS.some(function (w) { return w.id === rk; })`, and line 419 to clamp `correct: Math.min(RACE.gates, Math.max(0, Math.floor(Number(rb.correct)) || 0))`.

### 8. Canvas turns blank on resize while paused (or on unfocused start), and `requestAnimationFrame` spins at 60fps while paused
- **Severity:** Major
- **Location:** `race.js:93`, `race.js:98-99`, `race.js:101-105`, `race.js:122-129`, `race.js:187-194`, `race.js:204`
- **Problem:**
  1. `start()` calls `resize()` (`race.js:93`), schedules `frame`, and immediately calls `pause()` if `document.hidden || !document.hasFocus()` (`race.js:99`) before `draw()` has ever executed. Because `frame()` skips `draw()` while `phase === 'paused'` (`race.js:187`), the canvas behind the pause dialog stays completely blank.
  2. `resize()` (`race.js:101-105`) reassigns `canvas.width`/`canvas.height` (clearing the canvas buffer) without redrawing; rotating a phone or resizing the window while paused wipes the canvas blank until resumed. `resize()`/`draw()` also lack a guard for `width === 0 || height === 0` (where `x / W` in line 204 produces `NaN`).
  3. Line 193 schedules `raf = requestAnimationFrame(frame)` unconditionally even when `phase === 'paused'`, keeping an idle 60fps animation loop running for as long as the game remains paused.
- **Fix:** Guard `if (!width || !height) return;` in `draw()`; call `draw()` at the end of `resize()` when `s` exists (and before `pause()` in `start()`); cancel `raf` in `pause()` (`cancelAnimationFrame(raf)`) and restart `raf = requestAnimationFrame(frame)` in `resume()`.

---

## Minor Findings

### 9. Touch `pointer` state can leak across feedback/pause into the next gate, and keyboard auto-repeat causes steering overshoot
- **Severity:** Minor
- **Location:** `race.js:94-96`, `race.js:122-125`, `race.js:130-154`, `race.js:271`
- **Problem:**
  - `pointerdown` (`race.js:94`) checks `if (phase !== 'racing') return;` but not `s.feedback`, and neither `pass()` nor `pause()` clears `pointer = null`. A child resting/tapping a finger on the road near the end of feedback (or across pause) triggers an unintended `steer()` on the next gate when lifting their finger. `pointerup` also uses cached `width` instead of `rect.width` from the `getBoundingClientRect()` call it already makes.
  - Line 271 does not check `if (event.repeat) return;` (unlike line 269 for `Escape`/`P`). Holding `←`/`→` or `A`/`D` briefly triggers OS key auto-repeat, overshooting from lane 1 past lane 2 into lane 3 and spamming `announce()`.
- **Fix:** Check `if (phase !== 'racing' || s.feedback) return;` in `pointerdown` (and wrap `setPointerCapture` in `try/catch`); clear `pointer = null` in `pass()` and `pause()`; use `rect.left + rect.width / 2` in `pointerup`; ignore `event.repeat` for `←`/`→`/`A`/`D` in `keydown`.

### 10. `buildRace` deduplication omits emoji stripping, repeating identical division questions in 83% of level-2 races
- **Severity:** Minor
- **Location:** `engine.js:507`
- **Problem:** `buildRace` keys seen questions on `qq.prompt + JSON.stringify(qq.visual)`, whereas `buildLevel` (`engine.js:356`) strips `\p{Extended_Pictographic}`. In `division` level 2 (`"Share 10 🍎 equally between 2 friends. How many each?"`), 166 of 200 simulated races (83%) repeat the exact same maths problem with only the emoji swapped.
- **Fix:** Match `buildLevel`'s deduplication key: `var key = qq.prompt.replace(/\p{Extended_Pictographic}/gu, '') + '|' + JSON.stringify(qq.visual);`.

### 11. WebAudio `AudioContext` and `hum` oscillator remain running while paused, in garage, or on results; audio helpers lack `try/catch`
- **Severity:** Minor
- **Location:** `race.js:49`, `race.js:53-81`, `race.js:124`, `race.js:156`, `race.js:190`
- **Problem:** `silence()` only ramps `humGain` to `0` while leaving the `AudioContext` in `'running'` state with the `hum` oscillator active on the Pause dialog, Results screen, and Garage (after "Race again") until `leave()` closes it. This keeps the browser's audio thread active (and tab speaker badge on). Unlike `game.js:33-35`, `tone()`, `whoosh()`, `silence()`, and line 190 lack `try/catch`.
- **Fix:** Call `audio.suspend().catch(() => {})` on `pause()` and `garage()` (and after the finish fanfare finishes), and wrap `tone()`, `whoosh()`, and `silence()` in `try/catch`.

### 12. Undersized mobile/HUD text (`8px–11px`) and sub-AA contrast on selected lane number badge
- **Severity:** Minor
- **Location:** `style.css:67`, `style.css:75`, `style.css:79`, `style.css:112-113`, `style.css:121`
- **Problem:** `.race-road-label` is `9px` on desktop and **`8px`** on mobile (`<=600px`), `.race-question .eyebrow` and `.race-answer-map small` are **`10px`**, and `.race-vehicle > span` / `.race-selected` drop to **`11px`** on mobile — hard to read for 5–12 year olds on 360px screens. Additionally, `.race-answer-map small` applies `opacity: .75`, reducing contrast on the selected `#ffe39a` pill to **4.24:1** (below WCAG AA 4.5:1 for small text).
- **Fix:** Raise readable labels to at least `12px–13px` on mobile (or hide the decorative `.race-road-label` on `<=600px`), and drop `opacity: .75` on `.race-answer-map small` (7.74:1 with `#234b43`).

### 13. Screen reader issues on results medal / HUD counters, and garage vehicle selection yanks mobile scroll to top
- **Severity:** Minor
- **Location:** `race.js:92`, `race.js:158-159`, `race.js:257`
- **Problem:**
  - `race.js:158`: `<div class="race-medal" aria-label="${reward.medal} medal">` omits `role="img"` (unlike `game.js:154`), so many screen readers ignore `aria-label` on a generic `<div>`; when `reward.medal === 'finish'`, both `aria-label` and `announce()` (line 159) say `"finish medal"` instead of `"Finisher ribbon"` (`RACE_BRIEF.md:60`).
  - `race.js:92`: `#race-coins` (`🪙 0`) and `#race-streak` (`🔥 0`) have no `aria-label` (unlike `game.js:57, 122`), reading out raw emoji names.
  - `race.js:257`: Selecting a vehicle calls `garage()` -> `show(...)` (`game.js:19-25`), which calls `window.scrollTo({top: 0, behavior: 'instant'})` and replays `.screen` entrance animation — yanking a mobile user back to the top of the page when they tap Zoom Car or Dash Bike.
- **Fix:** Add `role="img"` to `.race-medal` and map `'finish'` to `'Finisher ribbon'` in both the label and `announce()`; add and update `aria-label` on `#race-coins` and `#race-streak`; update `aria-pressed` and `.race-selected` text in-place on vehicle click instead of re-rendering the entire screen via `show()`.

---

## Verified Working (No Issue Found)
- **Race rules & accounting:** `pass()` reads `s.lane` directly (last-instant keyboard/button lane changes are not lost to animation lag, and `s.feedback` blocks post-gate input); shield activates at streak 3, prevents slowdown and is consumed on wrong gate; magnet activates at streak 5 and doubles right-gate coins until a wrong gate; `s.recorded` guards `MJ.recordRace` so it runs once per completed race; quitting from pause/garage saves no coins or records; `p.race.vehicle` persists via `MJ.saveProgress`.
- **Listener & timer cleanup:** Leaving Turbo Race via `leave()` or re-entering via `open()` aborts the `AbortController` (0 leaked listeners on `window`, `document`, `app`, `canvas`, or `<dialog>`), cancels `raf`, and closes `AudioContext`. Double-starting is prevented because `show()` synchronously replaces the garage DOM.
- **Maths correctness (160,000 simulated gates):** Every gate across all 8 worlds × levels 1–4 has `total === 10`, 3 distinct string and numeric/fractional lanes, exactly one right answer matching `lanes[correctLane]`, and no picture-dependent `"How many ... count?"` or 2-choice `"Which ... is bigger?"` prompts leaking through.
- **Security (`innerHTML`):** All dynamic text in `race.js` (`w.name`, `v.name`, `b.name`, `b.text`, `g.prompt`, `g.lanes`, feedback `message`) is escaped via `esc()`, and all other interpolated values are static constants, validated enums, or numbers. No XSS vectors found.
- **Tone & reduced motion:** Encouraging, non-punishing copy throughout with no game-over state; `prefers-reduced-motion` disables speed lines, wobble, confetti, CSS animations/transitions, coin count-up, and slows road motion to 25%.
