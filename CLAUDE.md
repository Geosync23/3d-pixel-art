# Notes for AI agents working in this repository

Read `docs/HANDOFF.md` before changing anything. It explains the layout of the world, every system in `src/city.js`, the
performance budget and the known problems. `README.md` covers the rendering look and its art rules.

Standing rules that are easy to get wrong:

- **Build and look before reporting.** `npm run build`, then `node tools/shot.js` and read the screenshots and the console
  output. There are no automated tests; a clean build proves very little.
- **Lit things use `T()` / `M()` (toon). Emitting things use `GL()` / `G()` (glow).** Never use an emissive lit material for a
  light source. Use `T`, not `toon`, so the material follows the selected look.
- **Do not add point lights casually.** The scene is at about 49 and that is the budget. Interiors use painted light and additive patches, not point lights (see HANDOFF). Fake light with an additive oval on the
  ground (see the `fake` lamps and `dark` signs), or cull by distance first.
- **Dense detail must be merged.** Build it through `bayKit` (`B`, `Bg`, `flush`) or the same batching pattern in `car()`.
- **Never put a `//` comment in the middle of a multi-statement line** in `src/city.js`. It comments out the rest of the line.
  This has caused three real bugs.
- **Palettes hold at most 32 colours.** Scene colours are authored for the `rainCity` palette; the other looks are derived.
- **Sound can only start from a user gesture**, and the corner buttons are deliberately excluded from the auto-start handler.
- `build/index.html` is committed. Rebuild and commit it together with source changes.
- The story is "Proof of Life" (`docs/STORY.md`, data in `src/story/proof-of-life.js`). There is exactly one hotel on the street because the story sends you to its room 9.

The original brief for this phase is in `docs/NEXT_PROMPT.md`. The genre prototypes and the WWII level live under `src/proto/` and `src/marvaux/` with their own docs (`docs/PROTOTYPES.md`, `docs/WW2_CAMPAIGN.md`).
