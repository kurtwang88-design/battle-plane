# Battle Plane

A two-player pass-the-phone game of Bomb the Plane (炸飞机) for iPhone. It will work offline from the Home Screen.

**Status:** rules, hint and power-ups are built and tested. The screens are next.

- `npm run test:unit` runs the rules, hint and power-up tests.
- `npm run serve` serves the app at http://localhost:8133/battle-plane/.
- `npm run art` converts originals in `art-src/` (not in the repo) to WebP in `art/`.

## Decisions

- The mascot keeps the aviator goggles: they did not change his look.
- Hints are unlimited.
- The outline of a downed plane stays hidden by default (classic rules).
- The hint runs on the main thread. Its worst case is about 1 ms on a Mac, so it needs no Web Worker.
- Hit marks sit on a white disc so they stand out on a red plane.
