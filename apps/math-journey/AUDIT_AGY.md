# Math Journey — Code & Pedagogy Audit (`AUDIT_AGY.md`)

**Scope audited:** `index.html`, `style.css`, `engine.js`, `game.js` (against `DESIGN_BRIEF.md`).  
**Verification method:** Full line-by-line review plus programmatic fuzzing (40,000+ generated questions across all 8 worlds × 5 levels), exhaustive deterministic enumeration of all fraction distractors, exact WCAG 2.1 contrast calculation, and layout geometry verification at 360px mobile and desktop widths.

## Executive Summary

- **Critical:** 0
- **Major:** 9
- **Minor:** 11

**What passed cleanly:**
- **Core maths answers:** 0 incorrect answers and 0 equivalent-to-answer distractors across 40,000 fuzzed questions and exhaustive fraction enumeration.
- **Visual maths accuracy:** Analog clock hands (`(h % 12 + m / 60) * 30°` and `m * 6°`), circle pie arc geometry, and number-line ticks/markers are mathematically accurate.
- **Submission & scoring guards:** Double-submit on choices/keypad and double-recording on the results screen are properly blocked (`session.answered`, `session.recorded`, disabled buttons).
- **Child safety & tone:** Encouraging, shame-free copy, friendly boss art/names, no red error flashes, no trackers/ads/external scripts (only Google Fonts as specified), and `prefers-reduced-motion` is respected.

---

## 1. Maths Correctness & Question Generators (`engine.js`)

### [MAJOR] `engine.js:258-266` — Predictable `timeChoices` distractors let players solve 100% of Clock Tower questions without reading the clock
- **Problem:** `timeChoices()` iterates `cands = [t + 60, t - 60, t + step, t - step, ...]` in fixed order without shuffling. In **500/500 sampled questions across every level (L1–L5)**, the choices always contain three consecutive hours with identical minutes (`h-1:mm`, `h:mm`, `h+1:mm`), where the **middle hour is always the correct answer** (e.g., `["12:00","12:05","1:00","2:00"]` → `1:00`; `["2:30","4:30","3:45","3:30"]` → `3:30`). In addition, because `swapped` is unshifted ahead of `t + 60` and `t - 60`, `t + step` and `t - step` are skipped in >91% of L1–L4 questions, so minute-reading discrimination (`:15` vs `:30` vs `:45`, `:05` vs `:10`) is almost never tested, while Level 1 (`:00` o'clock only) shows off-level minute distractors like `12:05` or `12:55` via `swapped`.
- **Concrete fix:** Build distractors from shuffled subsets of hour offsets (`±60`, `±120`) and minute offsets (`±step`, `±2*step`), and only include `swapped` when `level >= 2` (and `m !== 0` for L1). For example, include at least one minute-offset candidate (`t ± step`) and shuffle `cands` before picking the 3 distractors so the answer is never systematically the middle of three consecutive same-minute times.

### [MINOR] `engine.js:80, 159-160, 168` — Singular/plural English grammar errors when count or factor is `1`
- **Problem:**
  - `engine.js:80` (`GEN.counting`): `'There are ' + n + '.'` outputs `"There are 1."` when `n === 1`.
  - `engine.js:159-160` (`GEN.multiplication` L1–L2): outputs `"Count in 10s, 1 times."` and `"1 groups of 10 = 10."` when `n === 1`.
  - `engine.js:168` (`GEN.multiplication` L3–L5, also surfaced in Star Summit L2–L5): outputs `"There are 1 bags with 4 🍪 cookies in each bag. How many altogether?"` when `bags === 1`.
- **Concrete fix:** Pluralise conditionally (`n === 1 ? 'There is 1.' : 'There are ' + n + '.'`; `n === 1 ? '1 time' : n + ' times'`; `n === 1 ? '1 group' : n + ' groups'`), and for the bags word problem either set `var bags = Math.max(2, n)` (preferred for a multi-group multiplication story) or use `'There is 1 bag'`.

### [MINOR] `engine.js:42, 79, 99` — Off-range distractors and skip-counting answers in Counting Meadow (ages 5–6)
- **Problem:**
  - `engine.js:42` (`numericChoices`) always includes `answer + 10` in `near`. For Counting Meadow Level 1 (`max = 5`), **454/668 (~68%)** of counting questions show distractors `11–15` (and 100% when `n === 1`, since only `2, 3, 11` are valid in `near`), well outside the level's 1–5 range.
  - `engine.js:99`: In Level 4 (`max = 20`), skip-counting picks `step` from `[2, 5, 10]` and `start = step * rng.int(0, 4)`, producing answers up to `70` (`40, 50, 60, ?`) in **140/238 (~59%)** of L4 skip-counting questions despite `max = 20`.
- **Concrete fix:** In `numericChoices`, only include `answer ± 10` when `spread >= 5` or `answer >= 10` (and accept an optional `max` cap for early levels). In `GEN.counting` skip-counting, cap `start` (or restrict `step` in L4) so `start + 3 * step` stays within or near `max`.

### [MINOR] `engine.js:229, 237` — Whole-number (`2/2`, `3/3`, `4/4`, `5/5`) and duplicate-value distractors in Fraction Falls
- **Problem:**
  - `engine.js:229` (`simplify`): `(base[0] + 1) + '/' + base[1]` generates unsimplified whole-number distractors `2/2`, `3/3`, or `4/4` on 3 of the 7 base fractions (~43% of simplify questions).
  - `engine.js:237` (`add`): `(s + 1) + '/' + dd` generates `dd/dd` (`5/5`, `6/6`, `8/8`, `10/10`, `12/12`) whenever `s === dd - 1` (~44% of add questions). Also, whenever `a1 === 1 && a2 === 1`, both `2/(2*dd)` and `1/dd` appear in `ch` (two mathematically equal distractors, e.g., `2/10` and `1/5` for `1/5 + 1/5`).
- **Concrete fix:** In `simplify`, replace `(base[0] + 1) + '/' + base[1]` with a proper fraction when `base[0] + 1 >= base[1]` (e.g., `(base[0]) + '/' + (base[1] + 2)`). In `add`, skip candidates where `+pr[0] >= +pr[1]` and check numeric equivalence against all already-selected entries in `ch`, not only `sAns`.

### [MINOR] `engine.js:147, 156-158` — Static subtraction hint wording & multiplication array dead code/orientation
- **Problem:**
  - `engine.js:147`: Subtraction L1–L2 hint tells the child `'Cross out ' + b + ' and count what is left.'`, even though `b` items are already crossed out in the non-interactive visual.
  - `engine.js:156-158`: Computes `rows` and `cols` and swaps them if `rows > 6`, then ignores both variables on line 158 and passes `rows: Math.min(n, t), cols: Math.max(n, t)`. For `5 × 2 = ?`, `explain` says `'5 groups of 2 = 10.'` while the array renders 2 rows of 5.
- **Concrete fix:** Change the L1–L2 subtraction hint to `'Count the pictures that are not crossed out.'`. In `GEN.multiplication`, remove the unused `rows`/`cols` swap or actually pass `{ rows: rows, cols: cols }` and align the array dimensions with `n` groups of `t` where it fits visually.

### [MINOR] `engine.js:365-372` — `checkAnswer` does not tolerate leading zeros in time or fraction inputs
- **Problem:** The comment on line 364 states `"tolerant to spaces, leading zeros"`, but line 368 only strips leading zeros when `/^-?\d+$/.test(s)` matches the entire string. An input of `'03:05'` fails against `'3:05'`, and `'01/2'` fails against `'1/2'`. (Currently all `:` and `/` questions use `mode: 'choice'`, so this only triggers if future levels or the `engine.js:346` fallback use `mode: 'input'`.)
- **Concrete fix:** In `norm()`, strip leading zeros on the hour before `:` (`s = s.replace(/^0+(\d+:)/, '$1')`) and on integer parts around `/` (`s = s.replace(/^0+(\d+)\/0*(\d+)$/, '$1/$2')`).

---

## 2. Game Structure (`engine.js`)

### [MAJOR] `engine.js:341-343` — Level deduplication key suppresses `'bigger'` questions to at most 1 per level while allowing identical arithmetic equations to repeat
- **Problem:** `buildLevel` deduplicates using `var key = qq.prompt + '|' + JSON.stringify(qq.visual);`.
  - In `GEN.counting` (`engine.js:82-87`), `'bigger'` always has `prompt: 'Which number is bigger?'` and `visual: null`, so every `'bigger'` question hashes to `'Which number is bigger?|null'` regardless of `[a, b]`. Across 50 seeds × 5 levels, a level can never contain more than 1 `'bigger'` question (instead of ~1/3 in L1–L2 and ~1/4 in L3–L5).
  - Conversely, in Addition L1–L2, Subtraction L1–L2, Multiplication L1–L2, and Counting (`count`), `qq.visual` contains a random `emoji`, so identical equations (e.g., `2 + 1 = ?`) hash differently and repeat in the same 8-question level (`50/50` seeds in Addition L1, `49/50` in Subtraction L1, `39/50` in Multiplication L1).
- **Concrete fix:** Build `key` from the mathematical identity of the question: strip decorative `emoji` from `visual`, and when `visual` is `null` and the prompt is generic (`'Which number is bigger?'`), include sorted `choices` (e.g. `qq.choices.slice().sort().join(',')`).

### [MAJOR] `engine.js:413` — Replaying a boss level to improve stars awards the +20 boss bonus coins repeatedly
- **Problem:** `recordResult` calculates `res.coinsEarned = (stars - prev) * 10 + (level === LEVELS_PER_WORLD ? 20 : 0);` whenever `stars > prev`. Defeating a boss with 2 stars (`prev = 0 → 2`) awards `40` coins; replaying to get 3 stars (`prev = 2 → 3`) awards `10 + 20 = 30` coins (total `70` instead of `50`), awarding the 20-coin boss bonus every time a star record improves.
- **Concrete fix:** Only award the boss bonus on the first victory:  
  `res.coinsEarned = (stars - prev) * 10 + (level === LEVELS_PER_WORLD && prev === 0 ? 20 : 0);`

### [MINOR] `engine.js:381-389` & `game.js:57, 149` — Unvalidated `localStorage` data can crash on load or inject HTML/attributes via unescaped `p.coins`, `p.stars`, `p.sound`
- **Problem:**
  - `loadProgress()` (`engine.js:386`) only checks `if (!(k in p))`, not field types. Corrupted storage such as `{"player": null}` or `{"stars": null}` passes the check and crashes `game.js` (`p.player.avatar`, `p.stars[...]`) with a `TypeError`.
  - `game.js:57` interpolates `MJ.totalStars(p)` and `p.coins` unescaped into `innerHTML`, and `game.js:149` interpolates `p.sound` unescaped into `aria-checked="'+p.sound+'"`. If `localStorage['mj-progress-v1']` contains tampered string values (same-origin storage injection), they break out into raw HTML/attributes.
- **Concrete fix:** Validate and coerce each field in `loadProgress()` (`stars` plain object of numbers `0..3`, `coins` finite number, `stickers` array of strings, `player` object with string `name`/`avatar`, `sound` boolean), and in `game.js` format with `Number(p.coins)`, `Number(MJ.totalStars(p))`, and `String(Boolean(p.sound))`.

---

## 3. UI Bugs, Visuals, Input, Accessibility & Mobile Layout (`game.js`, `style.css`, `index.html`)

### [MAJOR] `game.js:92-94` & `style.css:1` (`.object-grid`, `.object-add`) — Wide multiplication arrays (8–10 columns) and mobile addition grids overlap and become uncountable
- **Problem:**
  - `game.js:94` sets `grid-template-columns: repeat(${cols}, minmax(0, 1fr))` on `.object-grid`, while `style.css:1` caps `.object-grid` at `max-width: 300px; gap: 8px; font-size: clamp(22px, 5vw, 33px)`.
  - In Multiplication Mountains L1–L2, **800/1569 (~51%)** of array visuals have `cols >= 8` (up to `cols = 10` for the 10-times table and `8×2`, `9×2`, `10×2`). With 10 columns and nine `8px` gaps (`72px`) inside `300px`, each track is forced to `22.8px` while emojis render at `33px` font size (~`40–44px` wide on desktop), causing severe horizontal overlap and right-edge overflow.
  - On 360px mobile screens (`.question-card` inner width `286px`), `.object-add` (`game.js:93`) places two 5-column `.object-grid`s plus `+` side-by-side, leaving `~125px` per grid (`~21.8px` per cell for `22px` emojis), which overlaps on small phones.
- **Concrete fix:** Allow array `.object-grid` to expand up to `.visual`'s `540px` width and scale emoji font size by column count using a CSS custom property (e.g., `style="--cols:${cols};grid-template-columns:repeat(${cols},minmax(0,1fr))"` with `.object-grid.array-grid { max-width: 100%; font-size: clamp(16px, calc(72vw / var(--cols)), 30px); }`). For `.object-add`, pass `Math.min(5, count)` columns to `objects()` and stack or scale down font size below `420px`.

### [MAJOR] `game.js:81-88` — Unshaded fraction pie/bar segments have 1.18:1 contrast (no outer border) and bar shading wraps non-consecutively
- **Problem:**
  - `pie()` fills unshaded segments with `#eee9f4` and uses `stroke="#fffef7"` against `.question-card`'s `#fffef7` background with no outer outline. The contrast of `#eee9f4` on `#fffef7` is **`1.18:1`** (WCAG 1.4.11 requires `>= 3:1` for graphical components), and shaded `#a68bd7` vs unshaded `#eee9f4` is `2.41:1`. On bright screens, unshaded slices blend into the card, making it difficult to count total equal parts.
  - Line 83 (`((i - start + parts) % parts < shaded)`) wraps modulo `parts`. While circularly consecutive on a pie, on `shape === 'bar'` whenever `start + shaded > parts` (e.g., `parts: 4, shaded: 2, start: 3`), shaded blocks split to opposite ends of the bar instead of forming a contiguous block as specified in `DESIGN_BRIEF.md:69`.
- **Concrete fix:** Add a dark, high-contrast outline (`stroke="#3d5a51" stroke-width="2.5"`) around the pie/bar and dividers, and deepen the shaded fill (e.g., `#7c5cc4` vs `#e6e1f0`, with dark strokes giving `>= 5:1` edge contrast). When `shape === 'bar'`, clamp `start = Math.min(start, parts - shaded)` so shaded segments are always contiguous.

### [MAJOR] `game.js:180-182` — Pressing `Enter` in input mode fails to submit (or duplicates a digit) when focus is on a keypad button or Hint button
- **Problem:** Line 182 guards submission with `else if (event.key === 'Enter' && !event.target.closest('button')) { event.preventDefault(); keyInput('✓'); }`.
  - If a child clicks `💡 Hint`, then types digits on a physical keyboard (line 180 calls `keyInput()` without moving focus off `.hint-button`), pressing `Enter` does nothing because `event.target.closest('button')` is `.hint-button`.
  - If a child clicks a digit key on the on-screen keypad (e.g., `5`) and then presses `Enter` on a physical keyboard expecting to submit, the focused `<button data-key="5">` activates natively and appends another `5` instead of submitting.
- **Concrete fix:** Move focus to `.answer-display` when physical digit/operator/backspace keys are typed in `keydown` (line 180-181), or blur `.hint-button` / `[data-key]` buttons after pointer click (while preserving keyboard Tab+Enter accessibility on `×`, `💡 Hint`, `⌫`, and `✓`).

### [MAJOR] `game.js:62-70` — Profile modal lacks a Cancel button (trapping mobile users) and saving from Settings kicks the user to the Map
- **Problem:**
  - Opening **Settings → Edit** calls `profile()` (`game.js:149, 159`). The dialog (`game.js:66`) renders only `"Let’s explore →"` with no Cancel/Close button. On phones/tablets without an `Escape` key, the user cannot close the modal without submitting.
  - On submit (`game.js:69`), `profile()` unconditionally calls `map()` instead of staying on `settings()` when edited from Settings, and always displays first-time onboarding copy (`"Hello, adventurer!"`, `"Let’s explore →"`).
  - Pressing `Escape` on desktop closes the native `<dialog>` directly without invoking `closeDialog()` (`game.js:63`), leaving `returnFocus` unrestored.
- **Concrete fix:** Pass an `editing` flag (or check `screen === 'settings'`) in `profile()` to show a Cancel button (`button('Cancel', 'close-dialog')`), use `"Save"` button copy, and call `settings()` on submit when opened from Settings. Attach a `modal.addEventListener('close', ...)` handler to reliably restore `returnFocus` on `Escape`.

### [MAJOR] `style.css:1` (`.world-node`, `.map-scene`) — World map nodes overflow their fixed 190px height and overlap adjacent nodes
- **Problem:**
  - `.world-node` has fixed `height: 190px` (`width: 45%` desktop, `47%` mobile) at `left: 29% / 71%` and `top: (65 + i * 190) / 1650 * 100%`.
  - Inside `.world-node button`, the `132px` SVG island + 2-line wrapped `.world-name` (`~56px`, e.g., `"Multiplication Mountains"`) + 2-line `.world-meta` (`~32px`, `"Finish the previous world to unlock"`) total `~220px`, overflowing the `190px` button box and focus outline.
  - On desktop (`>= 900px`), `.map-scene` shrinks to `height: 1500px`, reducing vertical pitch between nodes to `172.7px` (`< 190px` node height and `< 205px` content height), while `left: 29%` (`width: 45%`, spanning `6.5%–51.5%`) and `left: 71%` (`48.5%–93.5%`) overlap horizontally by `3%` (`~22px`). On 360px mobile (`width: 47%`), horizontal overlap is `5%` (`~16px`) and overflow text collides with the next node.
- **Concrete fix:** Change `.world-node` from fixed `height: 190px` to `height: auto`, narrow `.world-node` slightly (`width: 42%` / `44%` mobile) or widen x-offsets (`25%` / `75%`), and increase `.map-scene` height (e.g., `1850px` across viewports, updating the SVG `viewBox` and node `y` pitch to `220px`) so islands never collide.

### [MAJOR] `style.css:1` (`.level-node`, `.title-logo span`) — WCAG AA contrast failures on Fraction Falls level buttons and Title logo
- **Problem:**
  - `.level-node` uses `color: var(--ink)` (`#234b43`) on `background: var(--accent)`. On Fraction Falls (`#9b5de5`), contrast is **`2.36:1`** (fails WCAG AA large text `>= 3:1` and normal text `>= 4.5:1`).
  - `.title-logo span` (`"Journey"`) uses `#e3a828` on `#e8f6ed`, contrast **`1.90:1`** (fails WCAG AA large text `>= 3:1`).
- **Concrete fix:** Set `color: #ffffff` on `.level-node` for dark accents (e.g. Fraction Falls `#9b5de5` → `4.46:1`, Clock Tower darkened to `#c93b92` → `4.8:1`) or render a high-contrast light inner badge with the world colour as a thick border. Darken `.title-logo span` to `#b57600` (`3.5:1` on `#e8f6ed`) or add a dark outline/text-shadow.

### [MINOR] `style.css:1` (`#app`) — Missing `safe-area-inset-left` (and `safe-area-inset-top` above 650px)
- **Problem:** `#app` sets 3-value `padding: 24px max(20px, env(safe-area-inset-right)) max(35px, env(safe-area-inset-bottom))`, applying `safe-area-inset-right` to both left and right sides and omitting `safe-area-inset-left` completely. In landscape mode on notched phones when the notch is on the left, left-side content is not inset, and `safe-area-inset-top` is only applied inside `@media(max-width:650px)`.
- **Concrete fix:** Use 4-value padding on `#app`:  
  `padding: max(24px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) max(35px, env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left));`

### [MINOR] `game.js:109, 111` — Input mode mobile keyboard overlap, `/` & `:` keypad layout/labels, and inconsistent filtering
- **Problem:**
  - Tapping `<input class="answer-display">` on touch devices pops up the native OS keyboard directly over the custom on-screen keypad.
  - When `q.answer` contains `/` or `:`, `.concat(...)` appends it as a 13th button dangling alone on row 5 below `✓` in the 3-column `.keypad`, its `aria-label` is raw punctuation (`"/"` / `":"`, often unspoken by screen readers), and `⌫` always announces `"Delete last digit"`.
  - Line 111 allows typing `/` and `:` into `.answer-display` on integer-only questions, inconsistent with `keydown` line 180 which gates `/` and `:` on `q.answer.includes(...)`.
- **Concrete fix:** Use `inputmode="none"` (or `readonly` on coarse-pointer devices while retaining physical `keydown`), integrate `/` or `:` neatly ahead of `✓` when needed, give them descriptive `aria-label`s (`"Fraction slash"`, `"Time colon"`, `"Backspace"`), and gate line 111's regex with the same `q.answer.includes(...)` check as line 180.

### [MINOR] `game.js:153` — `sound('tap')` overlaps simultaneously with `correct` / `wrong` / `hit` / `fanfare` audio
- **Problem:** The global click listener plays `sound('tap')` (440 Hz) on every button click at `audio.currentTime`, and answer / submit / next-question / sound-toggle handlers immediately play `correct` (523 Hz), `wrong` (280 Hz), `hit` (330 Hz), or `fanfare` at the exact same timestamp, producing a dissonant simultaneous chord on every answer.
- **Concrete fix:** Skip `sound('tap')` when the clicked button triggers its own feedback sound (`target.hasAttribute('data-answer')`, `target.dataset.key === '✓'`, `target.dataset.action === 'sound'`, or `next-question` on the last question).

### [MINOR] `game.js:92-93, 109, 127` & `style.css:1` (`.crossed`) — Accessibility & play progress-bar polish
- **Problem:**
  - `game.js:92-93`: Subtraction `.object-grid` indicates crossed-out items only visually via `.crossed` (`opacity: .35` + `::after` line, which itself inherits `.35` opacity), with no `role="img" aria-label="..."` describing how many items are crossed out. Screen readers read identical emojis with no indication of subtraction.
  - `game.js:109, 127`: Answering a question updates boss HP and streak, but never updates the level progress bar (`aria-valuenow` stays at `s.index`), so on the final question of a level the bar stalls at 7/8 (87.5%) or 9/10 (90%) even after answering.
- **Concrete fix:** Add `role="img" aria-label="..."` on the `objects` and `array` visual containers (e.g., `"5 items, 2 crossed out"`, `"3 rows of 4 items"`), apply fading only to the emoji glyph so the `.crossed:after` strike stays crisp, and update the progress bar width and `aria-valuenow` to `s.index + 1` inside `submit()`.

---

## 4. Child Safety & UX Tone

### [MINOR] `game.js:150, 165, 169` — Destructive "Reset progress" and "Leave level" dialogs highlight the destructive action as the bright gold `.primary` button
- **Problem:** `confirmDialog()` styles `"Keep exploring"` as a plain white `.secondary` button and `"Reset progress"` / `"Leave level"` as the bright golden `.primary` button — the exact same high-salience style used throughout the game for positive forward actions (`"Start adventure"`, `"Next question"`, `"Next adventure"`). Young children (ages 5–7) who tap the shiny gold button by habit can accidentally wipe all saved stars, coins, and stickers.
- **Concrete fix:** Make `"Keep exploring"` the `.primary` button and style `"Reset progress"` / `"Leave level"` as a quieter secondary button (e.g., `button('Keep exploring', 'close-dialog', 'primary')` + `button(confirmText, action, 'secondary')`).
