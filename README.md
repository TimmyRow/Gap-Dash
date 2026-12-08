# Gap Dash

**Find the gap. Keep moving.** A quick arcade survival game by TimmyRow.

[Play Gap Dash](https://gap-dash.timmyrow.chatgpt.site) · [Download the latest release](https://github.com/TimmyRow/Gap-Dash/releases/latest)

![Gap Dash in action](docs/gameplay.png)

Steer a glowing square through falling walls. The pace rises and the gaps narrow as you survive. Clear a wall for **10 points**; stay close to its center for a **5-point perfect-pass bonus**. One collision ends the run. Try again and beat your best.

## Controls

| Action | Control |
| --- | --- |
| Steer | Left / Right arrows or A / D |
| Touch or mouse | Hold and drag inside the arena |
| Start / retry | Space, Enter, or the on-screen button |
| Pause / resume | P, Escape, or the pause button |
| Sound | Sound button (off by default) |

The game pauses when you leave its tab. Your best score stays in this browser's local storage; it is not an online leaderboard. If storage is unavailable, play still works. Reduced-motion preferences suppress decorative trails and particles.

## Run locally

Requires Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. To build a static copy:

```sh
npm test
npm run build
npm run preview
```

Deploy `dist/` to any static web host. To play the release ZIP, extract it, serve its directory with a static HTTP server (for example `python -m http.server 8000`), and open `http://localhost:8000`. Opening the HTML directly as a file is not supported.

## Development

Built with Phaser and Vite. Gameplay runs in a renderer-independent simulation at a fixed 120 Hz; the canvas draws the arena while HTML provides menus and controls. Visuals and sound effects are generated in code. Google Fonts supplies Barlow Condensed and DM Sans, with system fallbacks.

`npm test` covers collision, scoring, movement limits, restart, storage failures, and seeded survival runs. The optional browser regression test uses Microsoft Edge: run `npm run dev -- --port 4187` in one terminal, then `node tests/browser.mjs` in another. It exercises keyboard, pointer and touch controls, pause, collision, restart, saved scores, and mobile layout. Screenshots are written outside the source directory under `../../outputs/gap-dash/`.

## License

MIT. See [LICENSE](LICENSE). Third-party dependencies retain their own licenses.
