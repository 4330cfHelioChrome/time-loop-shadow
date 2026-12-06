// Level specs for the generator: maps are built from simple shapes, plans say where each run goes.
const G = () => Array.from({ length: 12 }, (_, y) => Array.from({ length: 20 }, (_, x) => (y === 0 || y === 11 || x === 0 || x === 19 ? '#' : '.')));
const vl = (g, x, y0, y1, c = '#') => { for (let y = y0; y <= y1; y += 1) g[y][x] = c; };
const hl = (g, y, x0, x1, c = '#') => { for (let x = x0; x <= x1; x += 1) g[y][x] = c; };
const put = (g, x, y, c) => { g[y][x] = c; };
const out = (g) => g.map((r) => r.join(''));
const run = (...steps) => ({ steps });
const fixed = (...steps) => ({ steps, fixed: true });
const P = Math.PI;

const specs = [];

// 11 --------------------------------------------------------------- relay of three doors
{
  const g = G();
  [6, 11, 16].forEach((x) => vl(g, x, 1, 10));
  put(g, 6, 5, 'A'); put(g, 11, 5, 'B'); put(g, 16, 5, 'C');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 2, 3, 'a'); put(g, 8, 3, 'b'); put(g, 13, 3, 'c');
  specs.push({
    name: 'TAILWIND',
    hint: 'Three doors, three plates, and each plate sits behind the door before it. Record the shadows in order: a, then b, then c.',
    map: out(g),
    plan: [run(['to', 2, 3], ['commit']), run(['to', 8, 3], ['commit']), run(['to', 13, 3], ['commit']), run(['to', 18, 5])],
  });
}
// 12 --------------------------------------------------------------- vertical snake
{
  const g = G();
  [3, 6, 9].forEach((y) => hl(g, y, 1, 18));
  put(g, 5, 3, 'A'); put(g, 14, 6, 'B'); put(g, 5, 9, 'C');
  put(g, 2, 2, 'S'); put(g, 17, 10, 'E');
  put(g, 10, 2, 'a'); put(g, 16, 5, 'b'); put(g, 3, 8, 'c');
  specs.push({
    name: 'SWITCHBACK',
    hint: 'The building doubles back on itself: down through A, along to B, back through C. Each floor needs a shadow on its plate before the next one opens.',
    map: out(g),
    plan: [run(['to', 10, 2], ['commit']), run(['to', 16, 5], ['commit']), run(['to', 3, 8], ['commit']), run(['to', 17, 10])],
  });
}
// 13 --------------------------------------------------------------- lasers, then two doors
{
  const g = G();
  vl(g, 5, 1, 10, 'l'); vl(g, 8, 1, 10, 'm');
  vl(g, 12, 1, 10); put(g, 12, 5, 'A');
  vl(g, 16, 1, 10); put(g, 16, 5, 'B');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 10, 2, 'a'); put(g, 14, 8, 'b');
  specs.push({
    name: 'LASER ALLEY',
    hint: 'Plate a is behind the laser curtain, plate b behind plate a. Every shadow must cross the beams in a dark moment, so repeat your crossing exactly.',
    map: out(g),
    plan: [run(['to', 10, 2], ['commit']), run(['to', 14, 8], ['commit']), run(['to', 18, 5])],
  });
}
// 14 --------------------------------------------------------------- two patrols
{
  const g = G();
  vl(g, 8, 1, 10); put(g, 8, 5, 'A');
  vl(g, 17, 1, 10); put(g, 17, 5, 'B');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 3, 8, 'a'); put(g, 16, 9, 'b');
  specs.push({
    name: 'TWO SENTRIES',
    hint: 'Two guards patrol the hall in opposite directions. A shadow repeats your timing, so find a gap that is safe for it, then another for you.',
    map: out(g),
    equip: {},
    guards: [
      { path: [[11, 1], [11, 10]], speed: 2.2, range: 5, fov: 70 },
      { path: [[14, 10], [14, 1]], speed: 2.2, range: 5, fov: 70 },
    ],
    plan: [run(['to', 3, 8], ['commit']), run(['to', 16, 9], ['commit']), run(['to', 18, 5])],
  });
}
// 15 --------------------------------------------------------------- four beams
{
  const g = G();
  vl(g, 4, 1, 10, 'l'); vl(g, 7, 1, 10, 'm'); vl(g, 10, 1, 10, 'l'); vl(g, 13, 1, 10, 'm');
  vl(g, 16, 1, 10); put(g, 16, 5, 'A');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 14, 2, 'a');
  specs.push({
    name: 'THE LONG BLINK',
    hint: 'Four laser curtains in a row. Wait between them: the beams are only dark one phase at a time, and your shadow needs the same crossing.',
    map: out(g),
    plan: [run(['to', 14, 2], ['commit']), run(['to', 18, 5])],
  });
}
// 16 --------------------------------------------------------------- lasers between doors
{
  const g = G();
  vl(g, 4, 1, 10); put(g, 4, 5, 'A');
  vl(g, 7, 1, 10, 'm');
  vl(g, 9, 1, 10); put(g, 9, 5, 'B');
  vl(g, 12, 1, 10, 'l');
  vl(g, 14, 1, 10); put(g, 14, 5, 'C');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 2, 2, 'a'); put(g, 6, 2, 'b'); put(g, 11, 8, 'c');
  specs.push({
    name: 'SAFE PASSAGE',
    hint: 'Three vault doors with a laser curtain between each. Mind the order: a shadow can only reach the next plate once the previous door is held open.',
    map: out(g),
    plan: [run(['to', 2, 2], ['commit']), run(['to', 6, 2], ['commit']), run(['to', 11, 8], ['commit']), run(['to', 18, 5])],
  });
}
// 17 --------------------------------------------------------------- three terminals
{
  const g = G();
  vl(g, 7, 1, 10); put(g, 7, 5, 'A');
  vl(g, 11, 1, 10, 'l'); vl(g, 14, 1, 10, 'm');
  vl(g, 17, 1, 10); put(g, 17, 5, 'X');
  put(g, 2, 6, 'S'); put(g, 18, 5, 'E');
  put(g, 2, 2, 'a');
  put(g, 3, 9, 'x'); put(g, 9, 2, 'x'); put(g, 16, 2, 'x');
  specs.push({
    name: 'TRIPLE LOCK',
    hint: 'Three terminals, one vault door X: all must be pressed (SPACE) within a second. One is in the hall, one behind door A, one behind the lasers. Everybody presses at the same moment.',
    map: out(g),
    plan: [
      run(['to', 2, 2], ['commit']),
      run(['to', 16, 2], ['at', 15], ['press', 'interact'], ['commit']),
      run(['to', 9, 2], ['at', 15], ['press', 'interact'], ['commit']),
      run(['to', 3, 9], ['at', 15], ['press', 'interact'], ['to', 18, 5]),
    ],
  });
}
// 20 --------------------------------------------------------------- split second
{
  const g = G();
  vl(g, 6, 1, 10); put(g, 6, 5, 'A');
  vl(g, 9, 1, 10, 'l'); vl(g, 12, 1, 10, 'm');
  vl(g, 16, 1, 10); put(g, 16, 5, 'X');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 3, 2, 'a');
  put(g, 3, 9, 'x'); put(g, 14, 9, 'x');
  specs.push({
    name: 'SPLIT SECOND',
    hint: 'Two terminals on opposite sides of a laser curtain, pressed within one second of each other. Plan the arrival times, not just the routes.',
    map: out(g),
    plan: [
      run(['to', 3, 2], ['commit']),
      run(['to', 14, 9], ['at', 18], ['press', 'interact'], ['commit']),
      run(['to', 3, 9], ['at', 18], ['press', 'interact'], ['to', 18, 5]),
    ],
  });
}
// 21 --------------------------------------------------------------- crossed wires
{
  const g = G();
  hl(g, 7, 1, 3); put(g, 2, 7, 'C'); // alcove in the first room, door C
  vl(g, 7, 1, 10); put(g, 7, 5, 'A');
  vl(g, 14, 1, 10); put(g, 14, 5, 'B');
  put(g, 4, 2, 'S'); put(g, 17, 5, 'E');
  put(g, 5, 5, 'a'); put(g, 10, 3, 'c'); put(g, 2, 9, 'b');
  specs.push({
    name: 'CROSSED WIRES',
    hint: 'Door C is in the first room but its plate (c) is far away in the second. Plate b is locked in the alcove and opens the exit door B.',
    map: out(g),
    plan: [run(['to', 5, 5], ['commit']), run(['to', 10, 3], ['commit']), run(['to', 2, 9], ['commit']), run(['to', 17, 5])],
  });
}

// 18 --------------------------------------------------------------- long snake under two sentries
{
  const g = G();
  vl(g, 4, 1, 8); vl(g, 8, 3, 10); vl(g, 12, 1, 8); vl(g, 16, 3, 10);
  put(g, 2, 10, 'S'); put(g, 18, 10, 'E');
  specs.push({
    name: 'HIGH BEAMS',
    hint: 'Two sentries watch a long snake of corridors. One blackout lasts 3 s but the route takes far longer. A new blackout restarts the clock: chain every agent you have.',
    map: out(g),
    equip: { distorter: true },
    guards: [
      { path: [[6, 5]], sweep: { base: -P / 2, amp: 0.3, period: 4 }, range: 20, fov: 360 },
      { path: [[10, 6]], sweep: { base: P / 2, amp: 0.3, period: 4 }, range: 20, fov: 360 },
      { path: [[14, 5]], sweep: { base: -P / 2, amp: 0.3, period: 4 }, range: 20, fov: 360 },
      { path: [[17, 6]], sweep: { base: P / 2, amp: 0.3, period: 4 }, range: 20, fov: 360 },
    ],
    plan: [fixed(['at', 8.4], ['press', 'distorter'], ['commit']), fixed(['at', 5.6], ['press', 'distorter'], ['commit']), fixed(['at', 2.8], ['press', 'distorter'], ['commit']), fixed(['press', 'distorter'], ['to', 18, 10])],
  });
}
// 19 --------------------------------------------------------------- terminals in two floors
{
  const g = G();
  hl(g, 5, 1, 18); put(g, 3, 5, 'A');
  hl(g, 8, 1, 18); put(g, 16, 8, 'X');
  put(g, 2, 2, 'S'); put(g, 17, 10, 'E');
  put(g, 14, 2, 'a'); put(g, 17, 3, 'x'); put(g, 3, 7, 'x'); put(g, 10, 4, 'x');
  specs.push({
    name: 'FLOORS',
    hint: 'Three floors, three terminals, one vault door X in the floor. Plate a (top floor, far end) holds door A for the others.',
    map: out(g),
    plan: [
      run(['to', 14, 2], ['commit']),
      run(['to', 17, 3], ['at', 16], ['press', 'interact'], ['commit']),
      run(['to', 3, 7], ['at', 16], ['press', 'interact'], ['commit']),
      run(['to', 10, 4], ['at', 16], ['press', 'interact'], ['to', 17, 10]),
    ],
  });
}
// 22 --------------------------------------------------------------- three patrols
{
  const g = G();
  vl(g, 6, 1, 10); put(g, 6, 5, 'A');
  vl(g, 15, 1, 10); put(g, 15, 5, 'B');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 2, 2, 'a'); put(g, 13, 9, 'b');
  specs.push({
    name: 'CATWALK',
    hint: 'Three guards share the long hall. Look for the moment all three are facing away; shadows repeat the same gap.',
    map: out(g),
    guards: [
      { path: [[9, 1], [9, 10]], speed: 1.8, range: 3.5, fov: 60 },
      { path: [[11, 10], [11, 1]], speed: 1.8, range: 3.5, fov: 60 },
      { path: [[13, 1], [13, 10]], speed: 1.8, range: 3.5, fov: 60 },
    ],
    plan: [run(['to', 2, 2], ['commit']), run(['to', 13, 9], ['commit']), run(['to', 18, 5])],
  });
}
// 23 --------------------------------------------------------------- floors with doors and a beam
{
  const g = G();
  hl(g, 4, 1, 18); put(g, 3, 4, 'A');
  hl(g, 8, 1, 18); put(g, 15, 8, 'B');
  vl(g, 9, 5, 7, 'm');
  put(g, 2, 2, 'S'); put(g, 17, 10, 'E');
  put(g, 12, 2, 'a'); put(g, 14, 6, 'b');
  specs.push({
    name: 'DROP SHAFT',
    hint: 'Down through A, across the beam on the middle floor, down through B. The shadow on plate b has to cross the beam in the dark too.',
    map: out(g),
    plan: [run(['to', 12, 2], ['commit']), run(['to', 14, 6], ['commit']), run(['to', 17, 10])],
  });
}
// 24 --------------------------------------------------------------- tight beams
{
  const g = G();
  vl(g, 4, 1, 10, 'l'); vl(g, 6, 1, 10, 'm'); vl(g, 8, 1, 10, 'l');
  vl(g, 12, 1, 10); put(g, 12, 5, 'A');
  vl(g, 16, 1, 10); put(g, 16, 5, 'B');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 10, 2, 'a'); put(g, 14, 9, 'b');
  specs.push({
    name: 'PICKET FENCE',
    hint: 'The beams are only two tiles apart: you have well under a second between them. Shadows repeat the whole crossing, so aim for a clean rhythm.',
    map: out(g),
    plan: [run(['to', 10, 2], ['commit']), run(['to', 14, 9], ['commit']), run(['to', 18, 5])],
  });
}
// 25 --------------------------------------------------------------- patrol + beams + relay
{
  const g = G();
  vl(g, 6, 1, 10); put(g, 6, 5, 'A');
  vl(g, 9, 1, 10, 'l');
  vl(g, 16, 1, 10); put(g, 16, 5, 'B');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 3, 2, 'a'); put(g, 14, 9, 'b');
  specs.push({
    name: 'QUIET WING',
    hint: 'A laser curtain, then a patrolled hall. The gaps you need are the ones the shadows will repeat.',
    map: out(g),
    guards: [{ path: [[12, 1], [12, 10]], speed: 2.2, range: 5, fov: 70 }],
    plan: [run(['to', 3, 2], ['commit']), run(['to', 14, 9], ['commit']), run(['to', 18, 5])],
  });
}
// 26 --------------------------------------------------------------- four doors, vertical
{
  const g = G();
  [3, 5, 7, 9].forEach((y) => hl(g, y, 1, 18));
  put(g, 3, 3, 'A'); put(g, 16, 5, 'B'); put(g, 3, 7, 'C'); put(g, 16, 9, 'A');
  put(g, 2, 2, 'S'); put(g, 17, 10, 'E');
  put(g, 14, 2, 'a'); put(g, 4, 4, 'b'); put(g, 14, 6, 'c');
  specs.push({
    name: 'ELEVATOR',
    hint: 'Five floors, four doors. The last door is another A: the plate you left on the first floor still holds it open.',
    map: out(g),
    plan: [run(['to', 14, 2], ['commit']), run(['to', 4, 4], ['commit']), run(['to', 14, 6], ['commit']), run(['to', 17, 10])],
  });
}
// 27 --------------------------------------------------------------- grand central: four shadows
{
  const g = G();
  vl(g, 6, 1, 10); put(g, 6, 5, 'A');
  vl(g, 11, 1, 10); put(g, 11, 5, 'B');
  vl(g, 16, 1, 10); put(g, 16, 5, 'X');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 2, 2, 'a'); put(g, 8, 2, 'b');
  put(g, 3, 9, 'x'); put(g, 9, 9, 'x'); put(g, 14, 2, 'x');
  specs.push({
    name: 'GRAND CENTRAL',
    hint: 'Four shadows, the maximum: two hold plates, two press terminals, and you press the last one. Every press has to land inside the same second.',
    map: out(g),
    plan: [
      run(['to', 2, 2], ['commit']),
      run(['to', 8, 2], ['commit']),
      run(['to', 14, 2], ['at', 22], ['press', 'interact'], ['commit']),
      run(['to', 9, 9], ['at', 22], ['press', 'interact'], ['commit']),
      run(['to', 3, 9], ['at', 22], ['press', 'interact'], ['to', 18, 5]),
    ],
  });
}
// 28 --------------------------------------------------------------- beams then a patrol
{
  const g = G();
  vl(g, 4, 1, 10, 'l'); vl(g, 7, 1, 10, 'm');
  vl(g, 9, 1, 10); put(g, 9, 5, 'A');
  vl(g, 17, 1, 10); put(g, 17, 5, 'B');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 6, 2, 'a'); put(g, 16, 9, 'b');
  specs.push({
    name: 'DEEP COVER',
    hint: 'Beams first, then a guard patrolling the vault hall. Two crossings of the beams, two crossings of the hall: all of them have to be perfectly timed.',
    map: out(g),
    guards: [{ path: [[13, 1], [13, 10]], speed: 2.4, range: 5.5, fov: 80 }],
    plan: [run(['to', 6, 2], ['commit']), run(['to', 16, 9], ['commit']), run(['to', 18, 5])],
  });
}
// 29 --------------------------------------------------------------- terminals behind beams
{
  const g = G();
  vl(g, 5, 1, 10, 'l'); vl(g, 8, 1, 10, 'm');
  vl(g, 12, 1, 10); put(g, 12, 5, 'A');
  vl(g, 16, 1, 10); put(g, 16, 5, 'X');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 10, 2, 'a');
  put(g, 3, 9, 'x'); put(g, 14, 9, 'x'); put(g, 14, 2, 'x');
  specs.push({
    name: 'BLACK SITE',
    hint: 'Terminals on both sides of the beams and a vault door that wants all three at once. Cross the curtain with every shadow and press together.',
    map: out(g),
    plan: [
      run(['to', 10, 2], ['commit']),
      run(['to', 14, 2], ['at', 17], ['press', 'interact'], ['commit']),
      run(['to', 14, 9], ['at', 17], ['press', 'interact'], ['commit']),
      run(['to', 3, 9], ['at', 17], ['press', 'interact'], ['to', 18, 5]),
    ],
  });
}
// 30 --------------------------------------------------------------- the last loop
{
  const g = G();
  vl(g, 4, 1, 10); put(g, 4, 5, 'A');
  vl(g, 7, 1, 10, 'l'); vl(g, 10, 1, 10, 'm');
  vl(g, 12, 1, 10); put(g, 12, 5, 'B');
  vl(g, 17, 1, 10); put(g, 17, 5, 'X');
  put(g, 2, 5, 'S'); put(g, 18, 5, 'E');
  put(g, 2, 2, 'a'); put(g, 11, 2, 'b');
  put(g, 2, 9, 'x'); put(g, 11, 9, 'x');
  specs.push({
    name: 'THE LAST LOOP',
    hint: 'Every gadget at once: plates, beams, a patrolled hall and two terminals for the vault. Take your time. You have all 30 seconds and four shadows.',
    map: out(g),
    guards: [{ path: [[14, 1], [14, 10]], speed: 2, range: 5, fov: 70 }],
    plan: [
      run(['to', 2, 2], ['commit']),
      run(['to', 11, 2], ['commit']),
      run(['to', 11, 9], ['at', 14], ['press', 'interact'], ['commit']),
      run(['to', 2, 9], ['at', 14], ['press', 'interact'], ['to', 18, 5]),
    ],
  });
}
export const SPECS = specs;
