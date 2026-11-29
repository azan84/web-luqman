# Math Journey — design & UI brief (for Codex)

You are the **graphic designer + front-end builder**. The game structure and all maths live in
`engine.js` (written and tested by the orchestrator). **Do not change engine.js logic.** If you find a
bug in it, list it in `CODEX_NOTES.md` instead of editing it.

## Deliverables (in this folder, static files, no build step, no npm)
- `index.html` — loads `engine.js`, then `game.js`; links `style.css`.
- `style.css` — all styling.
- `game.js` — all UI/DOM code; uses only `window.MJ` from engine.js.
- `CODEX_NOTES.md` — short notes: design decisions, anything unfinished, engine issues found.

Only allowed external resource: Google Fonts (e.g. "Baloo 2" or "Fredoka" for headings, "Nunito" for body).
All art must be inline SVG / CSS / emoji you draw yourself — no image files, no CDNs, no libraries.

## Audience & feel
Kids aged about 5–12 (Malaysian site, English UI). It must look **very attractive**: like a polished
mobile kids' game — bright, rounded, chunky, friendly, juicy animations, big touch targets (min 56px),
high contrast text. Think storybook-adventure map, not a worksheet. Original art only (no copies of
existing games or characters).

## Screens / flow
1. **Title screen** — animated logo "Math Journey", a bouncing buddy, drifting clouds, sparkles.
   "Start adventure" button. First time: ask player's name (optional) + pick an avatar from ~8 emoji.
   Shows total stars / `MJ.MAX_STARS`, coins.
2. **World map** — a scrolling illustrated SVG map with a winding dotted path linking the 8 worlds in
   `MJ.WORLDS` order (each has `name, icon, color, age, blurb, buddy`). Each world is a themed island/
   landmark node drawn in its colour (meadow, beach, forest, mountains, desert, waterfall, clock tower,
   star summit). Locked worlds look greyed with a padlock. The player's avatar sits on the current
   world. Parallax clouds, gentle bobbing. Header bar: avatar+name, ⭐ total, 🪙 coins, 📒 sticker book,
   ⚙️ settings.
3. **World screen** — themed background in world colour, buddy character with speech bubble (blurb),
   5 level nodes on a path (level 5 = boss, drawn bigger with a crown/skull-free friendly monster,
   name from `MJ.BOSSES[worldId]`). Each node shows 0–3 stars from `MJ.starsFor(p, w, l)`; locked via
   `MJ.isUnlocked(p, w, l)`.
4. **Play screen** — `MJ.buildLevel(worldId, level)` returns `{total, boss, bossName, hearts, questions[]}`.
   - Progress bar (question i/total), streak flame counter, hint button (💡, shows `q.hint`,
     counts as hint used), quit button.
   - Prompt in large text. Render `q.visual` (may be null) — see visual spec below.
   - `q.mode === 'choice'`: big colourful answer bubbles from `q.choices`.
     `q.mode === 'input'`: an on-screen number pad (0–9, ⌫, ✓; also "/" and ":" keys when the
     answer contains them) + physical keyboard support. For input mode you may also offer a
     "show choices" helper — optional.
   - Check with `MJ.checkAnswer(q, given)`. Correct → happy pop, sparkle burst, buddy cheers, +streak.
     Wrong → gentle wobble (never scary/red-flash), show the right answer + `q.explain`, "Next" button.
     Always encouraging copy ("Nice try! ...").
   - **Boss level** (`boss: true`): boss monster on screen with HP bar (one hit per correct answer,
     HP = total), player has `hearts` (3) — a wrong answer loses a heart; 0 hearts = level failed.
     Boss gets hit animation when you are right.
5. **Results** — `MJ.scoreLevel(correct, total, hintsUsed>0, failed)` → 0–3 stars, then
   `MJ.recordResult(p, worldId, level, stars)` → `{newBest, coinsEarned, sticker}`. Animated stars
   dropping in one by one, confetti for ≥1 star, coin counter tick-up, sticker reveal when `sticker`.
   Buttons: Replay, Next level (if unlocked), Map.
6. **Sticker book** — grid of the 8 buddy stickers (`world.buddy` last token is the emoji; collected
   list in `p.stickers`). Uncollected = silhouette "?".
7. **Settings** — sound on/off (`p.sound`), reset progress (confirm dialog → `MJ.resetProgress()`),
   link "← Back to Luqman's Apps" to `../../apps.html`.

Progress object: `p = MJ.loadProgress()`; save with `MJ.saveProgress(p)` after changing name/avatar/sound.

## Visual spec (`q.visual`)
- `{type:'objects', emoji, count}` — draw `count` emoji in a neat grid (rows of 5 for counting).
- `{type:'objects', emoji, count, count2, op:'+'}` — two groups with a big "+" between.
- `{type:'objects', emoji, count, crossed, op:'−'}` — `count` emoji, the last `crossed` of them crossed out / faded.
- `{type:'objects', emoji, count, groups}` — `count` emoji to be shared: show `groups` empty plates/baskets
  below them (optionally animate dealing out after answering).
- `{type:'array', rows, cols, emoji}` — rows × cols grid.
- `{type:'pie', parts, shaded, shape:'circle'|'bar', start}` — SVG circle split in `parts` equal slices
  or a bar split in `parts` equal blocks; `shaded` consecutive parts coloured starting at index `start`.
- `{type:'pie2', a:[n,d], b:[n,d]}` — two circles side by side, labelled with their fractions.
- `{type:'clock', h, m}` — SVG analog clock, numbers 1–12, hour hand at the correct angle
  (`(h%12 + m/60) * 30°`), minute hand `m*6°`. Make it charming (clock-tower style).
- `{type:'numberline', min, max, mark}` — number line with ticks/labels, `mark` highlighted, a "?" on the next/previous slot.

## Juice & sound
- WebAudio-synthesised sounds only (tap, correct chime, wrong soft boop, star ding, level fanfare,
  boss hit); obey `p.sound`. Create AudioContext on first user gesture.
- Confetti/sparkle particles (canvas or DOM), springy button presses, screen transitions.
- Respect `prefers-reduced-motion` (turn off big motion, keep feedback).

## Technical
- Mobile-first, works 360px wide up to desktop; no horizontal scroll; safe-area insets.
- Keyboard: Tab/Enter on all buttons, number keys for input, 1–4 to pick choices.
- `aria-live` region announcing correct/wrong and the question; buttons have labels.
- Vanilla JS, ES2018 is fine, no frameworks. Keep everything robust: no console errors.
- `<title>Math Journey — Luqman Asri</title>`, meta description, theme-color, favicon as inline SVG emoji.
- Quality bar: this should look like the most polished page on the site.
