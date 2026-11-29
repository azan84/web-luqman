# Math Journey — design handoff

- Built all seven screens as static HTML/CSS/JavaScript; no build step, packages, image assets or external scripts. Google Fonts supplies Fredoka and Nunito, with local fallbacks.
- Art direction: soft mint skies, warm paper panels, golden raised buttons, original SVG floating islands and a smiling star guide. Each world has its own illustrated landmark, with gentle motion and clear locked states.
- Uses `window.MJ` for questions, checking, unlocks, scoring and progress. `engine.js` was not modified. The UI saves an additional `profileComplete` flag so an optional blank name does not reopen onboarding every visit.
- Includes every specified maths visual, touch number pad, physical keyboard input, hints, boss health/hearts, guarded answer submissions, rewards, sticker reveals, sound toggle, confirmation dialogs and progress reset. Correct answers advance through an explicit Next button so children can read the explanation.
- Accessibility: native buttons/dialogs, visible keyboard focus, labelled controls and progress bars, live question/answer announcements, 56px minimum controls, safe-area spacing and reduced-motion support. Sound uses optional WebAudio synthesis after a gesture.

## Validation and limitations

- `node --check game.js` passed.
- A Node DOM-stub smoke check passed navigation, a full perfect level, duplicate-answer protection, saved stars/coins, next-level navigation, quit confirmation, sticker/settings screens, sound persistence and confirmed reset.
- No browser automation or browser runtime was available here. Visual rendering, actual audio playback, screen-reader behavior and touch layouts still need a real-browser review; the DOM-stub check does not validate those.
- No engine issues identified. No requested functionality intentionally left unfinished. Progress storage retains the engine's existing browser-local, best-effort behavior.

## Turbo Race

- Added self-contained `race.js`, exposed as `window.MJRace.open(worldId, helpers)`. The small `game.js` integration supplies the world entry card, shared maths SVG renderer, progress object, screen/announcement helpers and return navigation. `index.html` loads the deferred script after `game.js` using the existing cache-bust convention; hashes remain for the orchestrator to refresh.
- Art direction: a chequered garage, mint Zoom Car and golden Dash Bike drawn originally in canvas, cream answer arches, a perspective rally road, parallax hills and eight world-specific roadside illustrations. Gold banners, flame trails, shield bubbles, orbiting magnetic coins, traffic lights, finish checks and confetti keep the race celebratory. Readable, scoped CSS is appended under `/* Turbo Race */`.
- Each gate receives 8.5 seconds at levels 1–2 or 6.3 seconds at levels 3–4. Boosts and slowdowns affect scenery/audio speed, never reduce the next question's reading window. Answers are also readable in the HUD while distant arches approach. Correct feedback lasts 2.2 seconds; wrong-answer explanations last 4.5 seconds. All ten gates finish regardless of accuracy.
- Bonuses use engine constants: shield at streak 3, magnet at streak 5 (including doubled coins on that gate), shield consumed by a wrong answer, magnet cleared on a wrong answer. Only completion calls `MJ.recordRace`, once. Vehicle preference is saved separately; quitting awards no race coins or record. Medal and best-record rules remain engine-owned.
- Supports arrow/A/D keys, direct 1/2/3 lane selection, swipes, road-half taps and 68px steering buttons. Native pause dialog supports Resume/Quit, Escape/P, automatic blur/hidden-tab pause, and explicit resume. RAF/listeners/audio are cleaned up on exit. Canvas is device-pixel-ratio aware; reduced motion suppresses wobble/speed lines and softens scenery motion. New questions, lane selections and outcomes use the existing live region.
- Optional WebAudio supplies a quiet speed-sensitive engine, countdown beeps, boost noise sweep, correct/coin chimes, gentle gate feedback and finish fanfare; all obey `p.sound`.
- Validation: Node DOM/canvas-stub smoke checks passed all eight worlds, both vehicles, full ten-gate perfect/zero/mixed outcomes, gold coin accounting, shield consumption, magnet activation, pause/resume, replay and quitting without recording. These exercise control flow and rendering calls, not actual pixels or browser accessibility. The installed Chromium launcher failed with a Snap system-profile timeout, so real-browser visual, touch, screen-reader and audio review remains outstanding.
- `engine.js` was left untouched, including its pre-existing working-tree changes. No engine issue was found during this implementation.
- Final checks: `node --check race.js && node --check game.js`.
