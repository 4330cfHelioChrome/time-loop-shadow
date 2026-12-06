// Six hand-made levels. Map legend (20 x 12 tiles):
//   #  wall            .  floor           S  start          E  exit
//   a b c  pressure plates      A B C  doors opened while the plate of the same letter is pressed
//   x  auth point (press SPACE)        X  auth door: opens when ALL auth points are pressed within 1 second
//   l m  laser tiles, blinking in opposite phases (1.5 s on / 1.5 s off)
// guards: path = tile coordinates they walk between. sweep = a sentry that turns on the spot.
//
// `solution` is only used by `npm run check`: every run but the last is committed as a shadow,
// the last run must reach the exit. Steps: goto x y | wait s | until s | press kind | commit.

export const LEVELS = [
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
    name: 'ANCHOR POINT',
    hint: 'Press E on a plate to drop a SHADOW ANCHOR: the plate stays pressed for 5 seconds after you step off. One shadow can now hold two plates in a row.',
    par: 1,
    equip: { anchor: true },
    map: [
      '####################',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '#......#..b..#.....#',
      '#......#.....#.....#',
      '#.S....A.....B....E#',
      '#......#.....#.....#',
      '#..a...#.....#.....#',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '#......#.....#.....#',
      '####################',
    ],
    guards: [],
    solution: [
      [
        ['goto', 2.5, 7.5], ['goto', 3.5, 7.5], ['press', 'anchor'], ['goto', 3.5, 5.5], ['goto', 10.5, 5.5],
        ['goto', 10.5, 3.5], ['commit'],
      ],
      [['goto', 12.5, 5.5], ['until', 3.6], ['goto', 18.5, 5.5]],
    ],
    breaks: [
      // same plan without the anchor: door A shuts as soon as the shadow leaves plate a
      [
        [['goto', 2.5, 7.5], ['goto', 3.5, 7.5], ['goto', 3.5, 5.5], ['goto', 10.5, 5.5], ['goto', 10.5, 3.5], ['commit']],
        [['goto', 12.5, 5.5], ['until', 3.6], ['goto', 18.5, 5.5]],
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
];
