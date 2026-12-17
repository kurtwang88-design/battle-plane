# Battle Plane

A two-player game of Bomb the Plane (炸飞机) for one iPhone. Each player hides 1, 2 or 3 planes, then they pass the phone and take turns shooting a square. Hitting a plane's head knocks it down.

**Play:** https://kurtwang88-design.github.io/battle-plane/

## Install on an iPhone

1. Open the link in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open it from the new icon while online and wait for "Ready offline ✓". After that it needs no network.

## What's new in v1.1

- Choose 1, 2 or 3 planes when you set up a game.
- New grown-up help, Plane map: from then on, every plane the child knocks down is shown in full.
- Leaving the phone right after a shot no longer loses the result. You see it when you come back, then pass the phone.
- New game asks before replacing a game, and the last finished game stays on Home.
- Settings show on the screen at once, and the hint knows about planes shown in full.
- Leaving during the winning shot no longer leaves the boards on screen.
- An update can be taken from the hand-over screen. A game in progress carries on after it, including games from v1.0.

## Develop

Plain HTML, CSS and JavaScript modules, with no build step.

- `npm run serve` serves the app at http://localhost:8133/battle-plane/.
- `npm run test:unit` tests the rules, hint, power-ups and game state. `npm test` plays it in WebKit at two iPhone sizes.
- `npm run release` runs every test and bumps the version. Commit and push to publish, then open the app online once and tap "Update available".
- `npm run art` converts originals in `art-src/` (not in the repo) to WebP in `art/`.

## Decisions

- The turn screen uses Layout A: the enemy sky is bigger because that is the board you tap.
- Whoever goes first also hides their planes first, so the phone changes hands every time.
- A square the spy has shown can't be shot, because it is already known to be a hit.
- The mascot keeps the aviator goggles.
- Hints are unlimited.
- The outline of a downed plane stays hidden by default (classic rules). Settings can turn it on.
- The hint runs on the main thread. Its worst case is about 1.5 ms in desktop WebKit, so it needs no Web Worker.
- "Speak results" only uses voices stored on the phone.
