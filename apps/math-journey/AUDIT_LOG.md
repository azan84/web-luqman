# Math Journey: build and audit log (2026-11-29)

| Role | Who |
|---|---|
| Orchestration, game structure, maths engine (`engine.js`) | Claude Opus 5.5 |
| Graphic design and UI (`index.html`, `style.css`, `game.js`) | ChatGPT Codex, `gpt-6-astra` (see `CODEX_NOTES.md`) |
| Audit | Claude Opus 5.5 (fuzz test + headless-browser playthrough), agy Gemini 4 Neon High (`AUDIT_AGY.md`), muse (`AUDIT_MUSE.md`) |

## Opus checks
- Fuzz test of 134,400 generated questions (8 worlds × 5 levels × 400 seeds). Each question must have its answer among the choices, no duplicate options, no negative answers, correct arithmetic, and no improper fraction distractors. Result: 0 failures.
- Playwright playthrough at 390×844 and 1366×850: profile, map, world, a full 3-star level, levels in every world, a lost boss fight, sticker book and settings. Result: no console errors and no horizontal scroll.

## Findings applied
Engine (Opus, from all three audits):
- Clock options: never three times with the same minutes (the "middle hour" giveaway). Every question mixes a wrong-hour and a wrong-minutes option, and always has 4 choices.
- Fraction options: no two options can have the same value, and no whole-number (n/n) distractors.
- The boss coin bonus is paid only once.
- Duplicate detection within a level ignores decorative emoji, and now allows several "bigger number" questions.
- ±10 distractors only for 2-digit answers. Skip counting stays within the level's range.
- Multiplication arrays show n rows of t, matching the explanation, up to 30 pictures.
- Clearer remainder wording, plural/singular fixes, Division level 1 uses ÷2 and ÷3.
- Saved progress is checked and repaired on load. Answer checking accepts "5 RM", "01/2" and "03:05".

UI (applied by Opus):
- Fraction shapes have a dark outline and stronger contrast. Bar shading is always one block.
- Array pictures scale with the number of columns.
- Enter submits even when focus is on the keypad or the hint button. Typed input only allows "/" and ":" when the answer needs them. No phone keyboard covers the on-screen keypad.
- Profile editing has Cancel and Save and returns to Settings. Escape restores focus.
- Reset and Leave dialogs make "Keep exploring" the big button.
- Progress bar advances on answer. Screen-reader labels no longer give away answers. Stars have `role="img"`.
- Map node overlap fixed. Level-node and logo contrast improved. Safe-area padding on all sides. Player name shown on phones.
- No tap sound clashing with answer sounds. Focus ring hidden on headings that only receive programmatic focus.

Not changed (judged harmless): unused `session.input` and `streakBest` state.
