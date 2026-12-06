// Six hand-made levels. Map legend (20 x 12 tiles):
//   #  wall            .  floor           S  start          E  exit
//   a b c  pressure plates      A B C  doors opened while the plate of the same letter is pressed
//   x  auth point (press SPACE)        X  auth door: opens when ALL auth points are pressed within 1 second
//   l m  laser tiles, blinking in opposite phases (1.5 s on / 1.5 s off)
// guards: path = tile coordinates they walk between. sweep = a sentry that turns on the spot.
//
// `solution` is only used by `npm run check`: every run but the last is committed as a shadow,
// the last run must reach the exit. Steps: goto x y | wait s | until s | press kind | commit.

const BASE = [
  {
    id: 1,
    name: 'FIRST SHADOW',
    hint: 'A door needs a pressure plate held down. Step on the plate, press F to commit the loop: a shadow will repeat your moves. Then walk to the exit.',
    par: 1,
    equip: {},
    map: [
      '####################',
      '#........#.........#',
      '#........#.........#',
      '#.S......#.........#',
      '#........#.........#',
      '#........#.........#',
      '#........A........E#',
      '#........#.........#',
      '#........#.........#',
      '#..a.....#.........#',
      '#........#.........#',
      '####################',
    ],
    guards: [],
    solution: [
      [['goto', 2.5, 9.5], ['goto', 3.5, 9.5], ['commit']],
      [['goto', 2.5, 6.5], ['goto', 18.5, 6.5]],
    ],
  },
  {
    id: 2,
    name: 'BLIND SPOT',
    hint: 'The sentry sweeps the room. Press Q to use the TIME DISTORTER: guards are blind for 3 seconds (once per loop). Time it, then run.',
    par: 0,
    equip: { distorter: true },
    map: [
      '####################',
      '#........#.........#',
      '#........#.........#',
      '#........#.........#',
      '#........#.........#',
      '#.S...............E#',
      '#..................#',
      '#........#.........#',
      '#........#.........#',
      '#........#.........#',
      '#........#.........#',
      '####################',
    ],
    guards: [{ path: [[13, 1]], sweep: { base: Math.PI / 2, amp: 0.8, period: 4 }, range: 11, fov: 50 }],
    solution: [[['goto', 7.5, 5.5], ['press', 'distorter'], ['goto', 18.5, 5.5]]],
    breaks: [[[['goto', 7.5, 5.5], ['goto', 18.5, 5.5]]]], // without the distorter the sentry sees you
  },
  {
    id: 3,
    name: 'THREE IS A CROWD',
    hint: 'Two doors in a row, one plate each. You can only stand on one plate: let your shadows hold the others. Shadows stay where your run ended.',
    par: 2,
    equip: {},
    map: [
      '####################',
      '#......#.....#.....#',
      '#..a...#.....#.....#',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '#.S....A.....B....E#',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '#..b...#.....#.....#',
      '#......#.....#.....#',
      '####################',
    ],
    guards: [],
    solution: [
      [['goto', 2.5, 2.5], ['goto', 3.5, 2.5], ['commit']],
      [['goto', 2.5, 9.5], ['goto', 3.5, 9.5], ['commit']],
      [['wait', 0.5], ['goto', 18.5, 5.5]],
    ],
  },
  {
    id: 4,
    name: 'RELAY',
    hint: 'Door B can only be opened from behind door A. Send a shadow to plate a first; a second shadow can then follow it through to plate b. Order matters: shadows repeat your runs in the order you recorded them.',
    par: 2,
    equip: {},
    map: [
      '####################',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '#..a...#..b..#.....#',
      '#......#.....#.....#',
      '#.S....A.....B....E#',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '####################',
    ],
    guards: [],
    solution: [
      [['goto', 2.5, 3.5], ['goto', 3.5, 3.5], ['commit']],
      [['goto', 6.5, 5.5], ['goto', 10.5, 5.5], ['goto', 10.5, 3.5], ['commit']],
      [['goto', 12.5, 5.5], ['until', 4.5], ['goto', 18.5, 5.5]],
    ],
    breaks: [
      // a single shadow on plate a opens door A only: door B stays shut
      [
        [['goto', 2.5, 3.5], ['goto', 3.5, 3.5], ['commit']],
        [['goto', 6.5, 5.5], ['goto', 12.5, 5.5], ['goto', 18.5, 5.5]],
      ],
    ],
  },
  {
    id: 5,
    name: 'BLINK',
    hint: 'Lasers blink in opposite phases. Touching one wipes ALL your shadows. Cross each laser line only while it is dark, and remember your shadows must cross it too.',
    par: 1,
    equip: {},
    map: [
      '####################',
      '#.......l..m...#...#',
      '#.......l..m.a.#...#',
      '#.S.....l..m...#...#',
      '#.......l..m...#...#',
      '#.......l..m...#...#',
      '#.......l..m...A..E#',
      '#.......l..m...#...#',
      '#.......l..m...#...#',
      '#.......l..m...#...#',
      '#.......l..m...#...#',
      '####################',
    ],
    guards: [],
    solution: [
      [
        ['goto', 7.5, 3.5], ['until', 1.55], ['goto', 10.5, 3.5], ['until', 3.05], ['goto', 13.5, 3.5],
        ['goto', 13.5, 2.5], ['commit'],
      ],
      [
        ['goto', 7.5, 3.5], ['until', 1.55], ['goto', 10.5, 3.5], ['until', 3.05], ['goto', 13.5, 3.5],
        ['goto', 13.5, 6.5], ['goto', 18.5, 6.5],
      ],
    ],
  },
  {
    id: 6,
    name: 'SIMULTANEOUS',
    hint: 'The vault door opens only if ALL three auth points are pressed (SPACE) within 1 second. You are one person: be your own accomplice. Mind the sentry behind the door.',
    par: 2,
    equip: { distorter: true },
    map: [
      '####################',
      '#.........#........#',
      '#..x......#........#',
      '#.........#........#',
      '#.........#........#',
      '#.S....x..X.......E#',
      '#.........#........#',
      '#.........#........#',
      '#.........#........#',
      '#..x......#........#',
      '#.........#........#',
      '####################',
    ],
    guards: [{ path: [[14, 1]], sweep: { base: Math.PI / 2, amp: 0.8, period: 4 }, range: 11, fov: 50 }],
    solution: [
      [['goto', 2.5, 2.5], ['goto', 3.5, 2.5], ['until', 20], ['press', 'interact'], ['commit']],
      [['goto', 2.5, 9.5], ['goto', 3.5, 9.5], ['until', 20], ['press', 'interact'], ['commit']],
      [
        ['goto', 2.5, 5.5], ['goto', 7.5, 5.5], ['until', 20], ['press', 'interact'], ['goto', 8.5, 5.5],
        ['press', 'distorter'], ['goto', 18.5, 5.5],
      ],
    ],
    breaks: [
      // only two auth points pressed: the vault stays shut
      [
        [['goto', 2.5, 2.5], ['goto', 3.5, 2.5], ['until', 20], ['press', 'interact'], ['commit']],
        [['goto', 2.5, 5.5], ['goto', 7.5, 5.5], ['until', 20], ['press', 'interact'], ['goto', 9.5, 5.5], ['goto', 18.5, 5.5]],
      ],
      // door open but no distorter: the sentry sees you
      [
        [['goto', 2.5, 2.5], ['goto', 3.5, 2.5], ['until', 20], ['press', 'interact'], ['commit']],
        [['goto', 2.5, 9.5], ['goto', 3.5, 9.5], ['until', 20], ['press', 'interact'], ['commit']],
        [['goto', 2.5, 5.5], ['goto', 7.5, 5.5], ['until', 20], ['press', 'interact'], ['goto', 18.5, 5.5]],
      ],
    ],
  },
  {
    id: 7,
    name: 'NIGHT SHIFT',
    hint: 'A patrolling guard walks the vault wing. Shadows repeat your timing exactly, so a route that is safe for you is safe for them too. Plate b opens the closet door B.',
    par: 2,
    equip: {},
    map: [
      '####################',
      '#........#.......#.#',
      '#........#.......#.#',
      '#.S......#.......#.#',
      '#........#.......#.#',
      '#........A.......BE#',
      '#........#.......#.#',
      '#........#.......#.#',
      '#..a.....#.......#.#',
      '#........#......b#.#',
      '#........#.......#.#',
      '####################',
    ],
    guards: [{ path: [[13, 1], [13, 10]], speed: 2.2, range: 6, fov: 90 }],
    solution: [
      [['goto', 2.5, 8.5], ['goto', 3.5, 8.5], ['commit']],
      [['goto', 8.5, 5.5], ['until', 5.5], ['goto', 15.5, 9.5], ['goto', 16.5, 9.5], ['commit']],
      [['goto', 8.5, 5.5], ['until', 6], ['goto', 18.5, 5.5]],
    ],
    breaks: [
      // walking in with no shadow on plate b: door B stays shut (and the guard sees you waiting)
      [
        [['goto', 2.5, 8.5], ['goto', 3.5, 8.5], ['commit']],
        [['goto', 8.5, 5.5], ['until', 6], ['goto', 18.5, 5.5]],
      ],
    ],
  },
  {
    id: 8,
    name: 'CROSSFIRE',
    hint: 'Two plates behind the laser curtain, two doors in front of the exit. Each shadow must cross both lasers while they are dark, and the shadow on plate b has to be there before you reach door B.',
    par: 2,
    equip: {},
    map: [
      '####################',
      '#.......l..m...#.#.#',
      '#.......l..m.a.#.#.#',
      '#.......l..m...#.#.#',
      '#.......l..m...#.#.#',
      '#.S.....l..m...A.BE#',
      '#.......l..m...#.#.#',
      '#.......l..m...#.#.#',
      '#.......l..m...#.#.#',
      '#.......l..m.b.#.#.#',
      '#.......l..m...#.#.#',
      '####################',
    ],
    guards: [],
    solution: [
      [
        ['goto', 7.5, 3.5], ['until', 1.55], ['goto', 10.5, 3.5], ['until', 3.05], ['goto', 13.5, 3.5],
        ['goto', 13.5, 2.5], ['commit'],
      ],
      [
        ['goto', 7.5, 3.5], ['until', 1.55], ['goto', 10.5, 3.5], ['until', 3.05], ['goto', 13.5, 3.5],
        ['goto', 13.5, 9.5], ['commit'],
      ],
      [
        ['goto', 7.5, 3.5], ['until', 1.55], ['goto', 10.5, 3.5], ['until', 3.05], ['goto', 14.5, 5.5],
        ['until', 5.5], ['goto', 18.5, 5.5],
      ],
    ],
    breaks: [
      [
        [['goto', 7.5, 3.5], ['until', 1.55], ['goto', 10.5, 3.5], ['until', 3.05], ['goto', 13.5, 3.5], ['goto', 13.5, 2.5], ['commit']],
        [['goto', 7.5, 3.5], ['until', 1.55], ['goto', 10.5, 3.5], ['until', 3.05], ['goto', 14.5, 5.5], ['until', 5.5], ['goto', 18.5, 5.5]],
      ],
    ],
  },
  {
    id: 9,
    name: 'DOUBLE EXPOSURE',
    hint: 'The hall is too long to cross in one 3 second blackout. Every agent has its own Time Distorter, and a new blackout restarts the 3 s: trigger yours, and let a shadow trigger another just before yours ends.',
    par: 1,
    equip: { distorter: true },
    map: [
      '####################',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#S................E#',
      '####################',
    ],
    guards: [{ path: [[10, 1]], sweep: { base: Math.PI / 2, amp: 0.2, period: 4 }, range: 12, fov: 120 }],
    solution: [
      [['until', 2.8], ['press', 'distorter'], ['commit']],
      [['press', 'distorter'], ['goto', 18.5, 10.5]],
    ],
    breaks: [
      // one blackout is not enough for the exposed stretch
      [[['press', 'distorter'], ['goto', 18.5, 10.5]]],
    ],
  },
  {
    id: 10,
    name: 'GRAND HEIST',
    hint: 'The vault door X needs both terminals pressed (SPACE) within 1 second. One terminal is in the entry hall, the other behind a door and the laser curtain. Plan the whole relay.',
    par: 2,
    equip: {},
    map: [
      '####################',
      '#......#..l..m..#..#',
      '#......#..l..m..#..#',
      '#..a...#..l..m.x#..#',
      '#......#..l..m..#..#',
      '#.S....A..l..m..X.E#',
      '#......#..l..m..#..#',
      '#......#..l..m..#..#',
      '#......#..l..m..#..#',
      '#..x...#..l..m..#..#',
      '#......#..l..m..#..#',
      '####################',
    ],
    guards: [],
    solution: [
      [['goto', 2.5, 3.5], ['goto', 3.5, 3.5], ['commit']],
      [
        ['goto', 9.5, 5.5], ['until', 1.55], ['goto', 12.5, 5.5], ['until', 3.05], ['goto', 15.5, 3.5],
        ['until', 20], ['press', 'interact'], ['commit'],
      ],
      [
        ['goto', 3.5, 9.5], ['until', 20], ['press', 'interact'], ['goto', 9.5, 5.5], ['until', 22.55],
        ['goto', 12.5, 5.5], ['until', 24.05], ['goto', 18.5, 5.5],
      ],
    ],
    breaks: [
      // nobody presses the second terminal: the vault stays shut
      [
        [['goto', 2.5, 3.5], ['goto', 3.5, 3.5], ['commit']],
        [
          ['goto', 9.5, 5.5], ['until', 1.55], ['goto', 12.5, 5.5], ['until', 3.05], ['goto', 15.5, 3.5],
          ['until', 20], ['press', 'interact'], ['commit'],
        ],
        [['goto', 9.5, 5.5], ['until', 22.55], ['goto', 12.5, 5.5], ['until', 24.05], ['goto', 18.5, 5.5]],
      ],
    ],
  },
];

import { GENERATED } from './levels-gen.js';
import { GENERATED2 } from './levels-gen2.js';
import { ORDER_ALL } from './levels-order.js';
import { TUNED } from './solutions-tuned.js';

// Levels 11-30 are produced by scripts/gen-levels.mjs (maps + solver-verified solutions).
const ORDER = [
  'TAILWIND', 'SWITCHBACK', 'LASER ALLEY', 'THE LONG BLINK', 'TWO SENTRIES', 'CROSSED WIRES', 'ELEVATOR', 'DROP SHAFT', 'PICKET FENCE', 'SAFE PASSAGE',
  'CATWALK', 'QUIET WING', 'SPLIT SECOND', 'FLOORS', 'TRIPLE LOCK', 'HIGH BEAMS', 'DEEP COVER', 'BLACK SITE', 'GRAND CENTRAL', 'THE LAST LOOP',
];
const HINTS = { 'THE LAST LOOP': 'Every gadget at once: plates, beams, a patrolled hall and two terminals for the vault door. Take your time: you have all 30 seconds and three shadows.' };
const HAND = [
  ...BASE,
  ...ORDER.map((name, i) => {
    const l = GENERATED.find((g) => g.name === name);
    return { ...l, id: BASE.length + 1 + i, hint: HINTS[name] || l.hint };
  }),
];
// Levels 31+ come from scripts/gen-random.mjs, already sorted from easy to hard.
// scripts/robustify.mjs re-times the scripted solutions so small timing mistakes still win.
export const LEVELS_UNSORTED = [...HAND, ...GENERATED2.map((l, i) => ({ ...l, id: HAND.length + 1 + i }))].map((l) => (TUNED[l.name] ? { ...l, solution: TUNED[l.name] } : l));
// scripts/difficulty.mjs --write sorts the levels after the tutorial by measured difficulty.
const byName = new Map(LEVELS_UNSORTED.map((l) => [l.name, l]));
export const LEVELS = ORDER_ALL.length === LEVELS_UNSORTED.length && ORDER_ALL.every((n) => byName.has(n)) ? ORDER_ALL.map((n, i) => ({ ...byName.get(n), id: i + 1 })) : LEVELS_UNSORTED;
