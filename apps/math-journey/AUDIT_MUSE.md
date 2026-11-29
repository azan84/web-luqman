# Math Journey audit (Muse) — 2026-11-29

Scope: `engine.js` (438 lines), `game.js` (186 lines), `index.html`, `style.css`, measured against `DESIGN_BRIEF.md`. No file except this report was edited. Every finding below was verified against the on-disk code; generator claims were additionally verified by executing `engine.js` under Node (12,000 generated levels across all worlds/levels/seeds, plus targeted probes). Note: an initial file read returned stale content for `engine.js`; all findings cite line numbers confirmed via direct reads of the current disk content.

Severity guide: **major** = a correct answer is rejected or a question is ambiguous/nonstandard; **minor** = real defect with small impact, dead code, or spec deviation; **critical** = none found.

## Findings

### Major

**M1 — Remainder notation is nonstandard, and the complete correct answer is marked wrong.**
`engine.js:190` builds e.g. `41 ÷ 9 = ? remainder 5` (`mode:'input'`, answer `4`). The `?` stands for the quotient while the remainder is given as information, which is not how division-with-remainder is written for children, and a child who types the full correct answer (`4 R 5`, `4 r 5`) is graded wrong: `checkAnswer` (`engine.js:365-371`) strips spaces to `4r5`, which does not equal `4` (verified by execution: `checkAnswer({answer:'4'},'4 R 5')` → `false`). On a boss level that costs a heart. Fix: reword to name the quotient explicitly, e.g. `` tot + ' ÷ ' + d + ' = ? (whole groups only; remainder ' + r + ')' ``, and either accept the full form in `checkAnswer` or keep input digits-only by tightening the `input` filter in `game.js:111` for this question shape.

### Minor

**m1 — Dead row/column swap in multiplication visuals.** `engine.js:157`: `if (rows > 6) { swap rows/cols }` has no effect — the visual on `engine.js:158` recomputes `rows: Math.min(n,t), cols: Math.max(n,t)` from scratch, and any case with `min(t,n) > 6` has product ≥ 70 so the `<= 50` gate already yields `visual: null` (verified: no rendered array visual in 4,000 sampled level 1–2 questions ever had `rows > 6`). Fix: delete lines 157's `if` block.

**m2 — Array visuals of up to 50 emoji for ages 7–9.** Same gate (`engine.js:158`) still renders e.g. 5×10 = 50 emoji grids (verified: ~14% of sampled level 1–2 multiplication questions render ≥ 40 emoji). Counting 50 pictures is heavy for level 1–2 and bloats the DOM. Fix: tighten the level ≤ 2 gate, e.g. `rows * cols <= 25 ? … : null`.

**m3 — Thin question variety in two spots (by design, but worth noting).** Division level 1 uses `tables: [2]` (`engine.js:179`), so all 8 questions are "share between 2 friends" (only the total/emoji vary). Counting `bigger` (`engine.js:85`) has prompt `Which number is bigger?` with `visual: null`, so the `buildLevel` dedupe key (`engine.js:341`) is identical for every `bigger` question and at most one can appear per level (verified: 0 of 200 sampled counting level-4 builds contained more than one). Neither is mathematically wrong. Fix (optional): widen the level-1 division tables (e.g. `[2, 5]` with small totals), nothing needed for `bigger`.

**m4 — Boss +20 coin bonus is re-awarded on every incremental improvement.** `engine.js:413`: `coinsEarned = (stars - prev) * 10 + (boss ? 20 : 0)` each time stars increase, so 1★ then 3★ pays 30 + 40 = 70 coins total, while a direct 3★ pays 50 (verified by execution). Capped by max stars, so not farmable — just inconsistent. Fix: grant the boss bonus once, e.g. `+ (level === LEVELS_PER_WORLD && prev === 0 ? 20 : 0)`.

**m5 — `checkAnswer` is stricter than children type.** `engine.js:366-368` strips only a *leading* `RM`, so `RM5` passes but `5RM` fails (verified); it also rejects `7:5` for `7:05` and `01/2` for `1/2` (verified). Currently unreachable through the generators (all time/fraction questions are choice-mode, and the `buildLevel` input-fallback at `engine.js:346` never fires — verified zero occurrences in 12,000 builds), but `game.js:109-111` builds `/`/`:` keypad keys and `inputmode="text"` for exactly such answers, so the dead path plus strict checker would bite the moment a typed fraction/time question is added. Fix: compare times/fractions numerically (e.g. parse `h:mm` to minutes, `n/d` by cross-multiplication) instead of by string.

**m6 — `loadProgress` does not validate shapes.** `engine.js:381-389` only fills *missing* keys; hand-edited or corrupt storage such as `stars: null` throws on next `starsFor`/`recordResult` access, and `coins: "5"` would string-concatenate on `p.coins += …` (`engine.js:415`). Fix: reset (or repair) when `typeof p.stars !== 'object'`, `typeof p.coins !== 'number'`, etc.

**m7 — Answer field accepts `/` and `:` even when the answer cannot contain them.** `game.js:111` sanitises typed input to `[^0-9/:]` unconditionally, while the keypad (`game.js:109`) only offers `/`/`:` when the answer includes them — and no current input-mode answer does (all are integers). Typing `3/` for answer `3` is graded wrong and can cost a boss heart. Fix: build the sanitiser regex from the answer the same way the keypad does.

**m8 — `aria-label` on elements with no role.** `game.js:16` (`.stars` span) and `game.js:140` (`.result-stars` div) carry `aria-label` but no `role`, so some screen readers ignore the label. Fix: add `role="img"` to both.

**m9 — Two visual `aria-label`s give away the answer to screen-reader users.** `game.js:87`: `3 of 4 equal parts coloured` directly answers `What fraction of the shape is coloured?`; `game.js:98`: `…, 5 highlighted, missing next number` plus the mark lets the listener compute the answer. The clock label (`game.js:97`) is correctly neutral. Fix: use neutral labels, e.g. `A shape split into ${parts} equal parts, some coloured` and `Number line from ${v.min} to ${v.max}`.

**m10 — Player name hidden on small screens.** `style.css:1` (`@media(max-width:650px){… .topbar .player-name{display:none} …}`) removes the name the brief requires in the header bar (avatar + name). Fix: shrink instead of hiding (e.g. smaller font / truncate with ellipsis).

**m11 — Dead state, never read or shown.** `session.input` is written in `game.js:108,117` but `submit` always reads the DOM input, never `session.input`; `p.streakBest` (`game.js:122`) is saved but never displayed anywhere. Harmless. Fix: remove, or show best streak on the results screen.

## Verified OK (no finding)

- **Generator maths**: all eight generators produce correct answers, valid distractors and correct explanations across the sweep: choice answers always present among distinct choices (min 4 for shade/time, 2–4 elsewhere); the fraction-add value guard (`engine.js:236-239`) correctly excludes equivalent-fraction distractors (zero duplicate-correct hits); remainders always satisfy `tot = d·qt + r, r < d`; money change always positive; `fmtTime`/`timeChoices` correct incl. 12-hour wrap and the `add === 90 → '1 and a half hours'` special case (`engine.js:273`).
- **Structure**: unlock chain, `scoreLevel` thresholds (incl. hint-blocks-3★ and boss-fail → 0), `recordResult`/coins/sticker-once, quit-without-saving, reset via `resetProgress` — all behave per the brief (verified by execution).
- **Flows/robustness**: double-submit blocked synchronously via `answered` (`game.js:120-121`) plus disabled controls and keyboard guards; boss hearts decrement only on wrong answers, `hearts === 0` ends the level, hearts cannot go negative; coin tick-timers and star sounds are cancelled on navigation via `screenTimers`; `dialog.close()` is only reachable from open dialogs.
- **Visuals vs. maths**: clock hand angles `(h%12+m/60)*30°` / `m*6°`, consecutive-from-`start` pie shading, `−` cross-out of exactly the last `crossed` items, `+` two-group layout, rows-of-5 counting grids, plates count, number-line `?`-on-target — all match the brief's visual spec.
- **XSS**: every user-influenced interpolation (player name/avatar, prompts, choices, hints, explains, buddy text) passes through `esc()` (11 call sites; attribute interpolation in `game.js:66` is quote-escaped); remaining unescaped interpolations are numbers or engine constants.
- **Tone/safety/English**: always-encouraging copy, no failure shaming, friendly boss names, Malaysian names + RM currency, optional name stored locally with a privacy note, no external requests except Google Fonts, sounds gated by `p.sound` + first-gesture `AudioContext`, `prefers-reduced-motion` honoured in JS and CSS, 56px minimum touch targets, `index.html:5-15` has viewport-fit, theme-color, description, title and deferred scripts in dependency order.
