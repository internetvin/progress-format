// Works out where everything on the map goes and draws it as an SVG.
// Both the picture (draw.mjs) and the clickable page (page/) use this, so they always match.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const BG = '#0a0a0a', INK = '#f5f5f5', MID = '#a6a6a6', DIM = '#8a8a8a', FRAME = '#5e5e5e';
const LEFT = 90; // where the first stop sits
const COL = 170; // from one stop to the next
const ROW = 104; // from one line to the next
const TRIES = 9; // how many more times to lay out an outcome whose lines still cross
const SIGN = 30; // extra room above "You are here" when another stop sits right over it
const LEAD = 60; // how far a line runs level past a stop before it turns, so it clears the name
const TURN = 48; // how wide a turn is
const KNOT = 6; // how far a line runs level on each side of a knot
const LANE = 18; // between two lines that change rows side by side
const GAP = 5; // how far a line stops short of one that crosses it
// The halftone from Vin's cutfile page.
export const halftone = (d, g) => { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); const b = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]; x.fillStyle = 'rgb('+g+','+g+','+g+')'; for (let i = 0; i < 64; i++) if (d > (b[(i>>3)%4][i%4] + .5) / 16) x.fillRect(i%8, i>>3, 1, 1); return c; };
export const TONE = [0.22, 120];

// Splits a name over lines of at most max characters.
function wrap(text, max) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const joined = `${lines.at(-1)} ${word}`.trim();
    if (joined.length > max && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = joined;
  }
  return lines;
}

// How far along each stop is: one step past the furthest stop it comes after.
function columns(whys) {
  const col = new Map();
  const find = (s) => {
    if (!col.has(s)) col.set(s, 1 + Math.max(-1, ...s.from.map(find)));
    return col.get(s);
  };
  whys.flatMap((w) => w.stops).forEach(find);
  return col;
}

const keyOf = (list) => list.map((s) => s.id).sort().join(' ');

// A stop that needs both b and something that already comes after b doesn't need its own line from b.
function needed(why) {
  const mine = new Set(why.stops);
  const before = (s) => s.from.filter((b) => mine.has(b));
  const known = new Map();
  const all = (s) => {
    if (!known.has(s)) known.set(s, new Set(before(s).flatMap((b) => [b, ...all(b)])));
    return known.get(s);
  };
  return new Map(why.stops.map((s) => [s, before(s).filter((b) => !before(s).some((o) => o !== b && all(o).has(b)))]));
}

// When several stops all lead to the same several stops, their lines meet in one line and then fan out again,
// so there's one path to follow and not one for every pair. The meeting point is a knot. It isn't a stop, and has no mark.
function tied(why, col) {
  const from = needed(why);
  const groups = new Map();
  for (const s of why.stops) if (from.get(s).length > 1) groups.set(keyOf(from.get(s)), [...(groups.get(keyOf(from.get(s))) ?? []), s]);
  const nodes = [...why.stops];
  for (const [key, to] of groups) {
    if (to.length < 2) continue;
    const knot = { id: `knot ${key}`, knot: true, to, before: col.get(to[0]) };
    from.set(knot, from.get(to[0]));
    for (const s of to) from.set(s, [knot]);
    nodes.push(knot);
  }
  return { why, nodes, from };
}

// The longest run of stops. It's drawn as one straight line to the end. It doesn't depend on how far we are, and neither
// does anything else about the rows, so progress never moves a stop to another place on the map.
function mainRun(nodes, from) {
  const live = nodes.filter((s) => !s.dropped);
  const longest = (step) => {
    const known = new Map();
    const go = (s) => {
      if (!known.has(s)) known.set(s, [s, ...step(s).map(go).reduce((a, b) => (b.length > a.length ? b : a), [])]);
      return known.get(s);
    };
    return go;
  };
  const back = longest((s) => from.get(s)), on = longest((s) => live.filter((n) => from.get(n).includes(s)));
  return live.map((s) => [...back(s).slice(1).reverse(), ...on(s)]).reduce((a, b) => (b.length > a.length ? b : a));
}

// Lays out one why. Between two columns is a gap, where lines change rows. Stops that come after exactly the same stops
// share one line there, a bundle, because everything on its left leads to everything on its right. Every other
// bundle gets a lane of its own, so no two lines run on top of each other.
function plan({ nodes, from }, col, cols, also) {
  const main = mainRun(nodes, from);
  const live = nodes.filter((s) => !s.dropped);
  const tips = live.filter((s) => !live.some((n) => from.get(n).includes(s)));
  const END = { end: true };
  // A track carries a stop's line past other columns, to wherever it's needed last.
  const tracks = new Map();
  for (const s of nodes) {
    const to = Math.max(...nodes.filter((n) => from.get(n).includes(s)).map((n) => col.get(n)), ...(also.get(s) ?? []), tips.includes(s) ? cols : 0) - 1;
    if (to > col.get(s)) tracks.set(s, { track: s, first: col.get(s) + 1, last: to });
  }
  const units = [
    ...nodes.map((s) => ({ what: s, first: col.get(s), last: col.get(s) })),
    ...[...tracks.values()].map((t) => ({ what: t, first: t.first, last: t.last })),
  ];
  const unit = new Map(units.map((u) => [u.what, u]));
  // Where a stop's line is when it reaches the gap before a column.
  const source = (s, gap) => unit.get(gap === col.get(s) + 1 ? s : tracks.get(s));

  const gaps = Array.from({ length: cols + 1 }, () => new Map());
  const add = (gap, sources, target) => {
    const key = keyOf(sources);
    if (!gaps[gap].has(key)) gaps[gap].set(key, { key, from: sources.map((s) => source(s, gap)), to: [] });
    gaps[gap].get(key).to.push(target);
  };
  const end = { what: END, first: cols, last: cols, row: 0 };
  for (const s of nodes) if (from.get(s).length) add(col.get(s), from.get(s), unit.get(s));
  for (const [s, t] of tracks) add(t.first, [s], unit.get(t));
  add(cols, tips, end);
  const bundles = gaps.map((g) => [...g.values()]);
  const through = gaps.map((_, g) => units.filter((u) => u.first < g && u.last >= g));

  // What a gap costs with its bundles in this order from left to right.
  const price = (g, order) => {
    let cost = 0;
    order.forEach((b, i) => {
      for (let r = b.lo + 1; r < b.hi; r++) {
        if (b.rows.has(r)) continue;
        if (through[g].some((u) => u.row === r)) cost += 12;
        order.forEach((o, k) => {
          if (o === b) return;
          const goesIn = o.from.some((u) => u.row === r), comesOut = o.to.some((u) => u.row === r);
          if ((goesIn && comesOut) || (goesIn && k > i) || (comesOut && k < i)) cost += 12;
        });
      }
      // A line has to leave a row before another one joins it, or it would look like both go on together.
      for (const o of order.slice(0, i)) if (o.lo < o.hi && o.to.some((t) => b.from.some((u) => u.row === t.row))) cost += 200;
    });
    return cost;
  };
  const measure = (g) => {
    let cost = 0;
    for (const b of bundles[g]) {
      const rows = [...b.from, ...b.to].map((u) => u.row);
      b.rows = new Set(rows);
      b.lo = Math.min(...rows); b.hi = Math.max(...rows);
      cost += (b.hi - b.lo) * 2 + (b.rows.size - 1) * 3;
    }
    // Try the lanes in every place, one at a time.
    let order = [];
    for (const b of bundles[g].filter((q) => q.lo < q.hi)) {
      let best = null;
      for (let i = 0; i <= order.length; i++) {
        const next = [...order.slice(0, i), b, ...order.slice(i)];
        const c = price(g, next);
        if (!best || c < best.c) best = { c, next };
      }
      order = best.next;
    }
    // Bundles that only go straight have no lane, but other lines can still cross them.
    const straight = bundles[g].filter((b) => b.lo === b.hi);
    let over = price(g, order);
    for (const b of order) for (let r = b.lo + 1; r < b.hi; r++) if (!b.rows.has(r) && straight.some((o) => o.lo === r)) over += 12;
    return { cost: cost + over, crossed: over, order };
  };
  const total = () => {
    const used = units.filter((u) => u.row !== null).map((u) => u.row);
    let cost = (Math.max(...used) - Math.min(...used)) * 8;
    for (let g = 1; g <= cols; g++) cost += measure(g).cost;
    return cost;
  };
  const clash = (u, r) => units.some((o) => o !== u && o.row === r && o.first <= u.last && o.last >= u.first);

  // Start with every line in the nearest free row, then keep moving and swapping whatever makes the map easier to follow.
  // Where that ends depends on the start, so try a few and keep the best.
  for (const u of units) u.row = null;
  main.forEach((s, i) => {
    unit.get(s).row = 0;
    const t = tracks.get(s);
    if (t && t.last < (i + 1 < main.length ? col.get(main[i + 1]) : cols)) unit.get(t).row = 0;
  });
  const movable = units.filter((u) => u.row === null);
  const settle = (order) => {
    for (const u of movable) u.row = null;
    for (const u of order) for (let d = 0; u.row === null; d++) for (const r of [-d, d]) if (u.row === null && !clash(u, r)) u.row = r;
    let best = total();
    for (let again = true, n = 0; again && n < 20; n++) {
      again = false;
      for (const u of order) {
        const used = units.map((o) => o.row);
        let to = u.row;
        for (let r = Math.min(...used) - 1; r <= Math.max(...used) + 1; r++) {
          if (clash(u, r)) continue;
          u.row = r;
          const c = total();
          if (c < best) { best = c; to = r; again = true; }
        }
        u.row = to;
      }
      order.forEach((a, i) => {
        for (const b of order.slice(i + 1)) {
          const [ra, rb] = [a.row, b.row];
          if (ra === rb) continue;
          a.row = rb; b.row = ra;
          const c = clash(a, rb) || clash(b, ra) ? Infinity : total();
          if (c < best) { best = c; again = true; } else { a.row = ra; b.row = rb; }
        }
      });
      // Close up any empty row.
      for (const side of [-1, 1]) for (let r = side; order.some((u) => u.row * side > r * side); r += side) {
        if (units.some((u) => u.row === r)) continue;
        const beyond = order.filter((u) => u.row * side > r * side);
        for (const u of beyond) u.row -= side;
        const c = beyond.some((u) => clash(u, u.row)) ? Infinity : total();
        if (c < best) { best = c; again = true; r -= side; } else for (const u of beyond) u.row += side;
      }
      // Trade two whole rows, so a stop and the rest of its line move together. Only once nothing smaller helps.
      if (again) continue;
      const [top, low] = [Math.min(...units.map((o) => o.row)), Math.max(...units.map((o) => o.row))];
      for (let r = top; r < low; r++) for (let q = r + 1; q <= low; q++) {
        if (r === 0 || q === 0) continue;
        const trade = () => { for (const o of order) if (o.row === r) o.row = q; else if (o.row === q) o.row = r; };
        trade();
        const c = order.some((o) => clash(o, o.row)) ? Infinity : total();
        if (c < best) { best = c; again = true; } else trade();
      }
      // Open a new row for one line, and push the rows beyond it outward.
      if (again) continue;
      for (const u of order) for (let r = top; r <= low; r++) {
        if (r === 0) continue;
        const was = order.map((o) => o.row);
        for (const o of order) if (o !== u && o.row * Math.sign(r) >= Math.abs(r)) o.row += Math.sign(r);
        u.row = r;
        const c = order.some((o) => clash(o, o.row)) ? Infinity : total();
        if (c < best) { best = c; again = true; } else order.forEach((o, i) => { o.row = was[i]; });
      }
    }
    return { best, rows: movable.map((u) => u.row) };
  };
  const starts = [[...movable].sort((a, b) => a.first - b.first), [...movable].sort((a, b) => b.first - a.first), [...movable].sort((a, b) => (b.last - b.first) - (a.last - a.first))];
  let found = starts.map(settle).reduce((a, b) => (b.best < a.best ? b : a));
  // If lines still cross, start from other places too.
  const crossed = (rows) => {
    movable.forEach((u, i) => { u.row = rows[i]; });
    return gaps.some((_, g) => g > 0 && measure(g).crossed > 0);
  };
  for (let k = 0; k < TRIES && crossed(found.rows); k++) {
    const list = starts[k % starts.length], at = Math.ceil(((k + 1) * list.length) / (TRIES + 1));
    const next = settle([...list.slice(at), ...list.slice(0, at)]);
    if (next.best < found.best) found = next;
  }
  movable.forEach((u, i) => { u.row = found.rows[i]; });
  const lanes = gaps.map((_, g) => (g ? measure(g).order.map((b) => b.key) : []));
  return { nodes, from, tips, lanes, row: (s) => unit.get(s).row, rowAt: (s, gap) => source(s, gap).row, rows: units.map((u) => u.row) };
}

function text(cls, x, y, lines, step = 17) {
  return `<text class="${cls}" x="${x}">${lines.map((l, k) => `<tspan x="${x}" y="${y + k * step}">${esc(l)}</tspan>`).join('')}</text>`;
}

// Turns links into the lines to draw, so that a stretch several of them share is drawn once.
export function tidy(links) {
  const joined = (list) => {
    const out = [];
    for (const [p0, p1] of list.sort((a, b) => a[0] - b[0])) {
      if (out.length && p0 <= out.at(-1)[1]) out.at(-1)[1] = Math.max(out.at(-1)[1], p1);
      else out.push([p0, p1]);
    }
    return out;
  };
  const without = (runs, holes) => holes.reduce((left, [h0, h1]) => left.flatMap(([p0, p1]) => [[p0, Math.min(p1, h0)], [Math.max(p0, h1), p1]].filter(([a, b]) => b > a)), runs);
  // Finished lines win.
  const kinds = ['did', 'did q', 'will'];
  const level = new Map(), upright = new Map(), slants = new Map();
  const put = (map, key, k, run) => {
    if (!map.has(key)) map.set(key, { did: [], 'did q': [], will: [] });
    map.get(key)[k].push(run);
  };
  for (const k of kinds) for (const l of links.filter((q) => q.kind === k)) for (const [x0, y0, x1, y1] of l.lines) {
    if (y0 === y1) put(level, y0, k, [x0, x1]);
    else if (x0 === x1) put(upright, x0, k, [Math.min(y0, y1), Math.max(y0, y1)]);
    else if (!slants.has(`${x0} ${y0} ${x1} ${y1}`)) slants.set(`${x0} ${y0} ${x1} ${y1}`, { kind: k, x0, y0, x1, y1 });
  }
  const parts = [...slants.values()];
  // Where an upright line crosses a level one, the level one stops short on both sides, so it reads as passing behind.
  const uprights = [...upright].map(([x, by]) => [x, joined(kinds.flatMap((k) => by[k]).map((r) => [...r]))]);
  const spread = (map, holes, make) => {
    for (const [key, by] of map) {
      let taken = [];
      for (const k of kinds) {
        for (const run of without(without(joined(by[k]), taken), holes(key))) parts.push({ kind: k, ...make(key, run) });
        taken = [...taken, ...by[k]];
      }
    }
  };
  spread(upright, () => [], (x, [y0, y1]) => ({ x0: x, y0, x1: x, y1 }));
  spread(level, (yy) => uprights.filter(([, runs]) => runs.some(([a, b]) => a < yy && b > yy)).map(([x]) => [x - GAP, x + GAP]), (yy, [x0, x1]) => ({ x0, y0: yy, x1, y1: yy }));
  return parts;
}

export function drawing({ whys }) {
  const col = columns(whys);
  const names = whys.flatMap((w) => w.stops);
  const mixed = names.some((n) => n.suggested) && names.some((n) => !n.suggested);
  const maybe = (n) => (mixed && n.suggested ? ' maybe' : '');
  const at = new Map();

  // Work out where everything goes.
  const ties = whys.map((w) => tied(w, col));
  let cols = Math.max(4, ...names.map((s) => col.get(s) + 1));
  // Knots get narrow columns of their own, between the stops they join.
  const knots = ties.flatMap((t) => t.nodes.filter((n) => n.knot));
  const narrow = [...new Set(knots.map((k) => k.before))];
  const shifted = (c) => c + narrow.filter((n) => n <= c).length;
  for (const s of names) col.set(s, shifted(col.get(s)));
  for (const k of knots) col.set(k, shifted(k.before) - 1);
  cols = shifted(cols);
  const isNarrow = new Set(knots.map((k) => col.get(k)));
  // Which other whys' stops each stop also leads to.
  const also = new Map();
  const visits = [];
  for (const w of whys) for (const s of w.stops) for (const b of s.from.filter((q) => !w.stops.includes(q))) {
    also.set(b, [...(also.get(b) ?? []), col.get(s)]);
    visits.push([b, s]);
  }
  const plans = new Map(ties.map((t) => [t.why, plan(t, col, cols, also)]));
  const whyOf = new Map(ties.flatMap((t) => t.nodes.map((s) => [s, t.why])));
  // A gap is as wide as its lanes need. Lines that go to another why get the last lanes.
  const own = Array.from({ length: cols + 1 }, (_, g) => Math.max(0, ...whys.map((w) => plans.get(w).lanes[g].length)));
  const X = [LEFT];
  for (let g = 1; g <= cols; g++) {
    const lanes = own[g] + visits.filter(([, s]) => col.get(s) === g).length;
    X.push(X[g - 1] + (isNarrow.has(g - 1) ? KNOT : LEAD) + TURN + Math.max(0, lanes - 1) * LANE + (isNarrow.has(g) ? KNOT : COL - LEAD - TURN) + (g === cols ? 10 : 0));
  }
  const endX = X[cols];
  const W = endX + 330;
  const laneX = (g, i) => X[g - 1] + (isNarrow.has(g - 1) ? KNOT : LEAD) + TURN / 2 + i * LANE;
  let y = 28;
  for (const w of whys) {
    const p = plans.get(w);
    const now = w.stops.find((s) => s.now);
    const tight = now && w.stops.some((s) => col.get(s) === col.get(now) && p.row(s) === p.row(now) - 1);
    // Where a row is, counted from the straight line. The room for the sign pushes the rows beyond it outward.
    p.down = (r) => r * ROW + (!tight ? 0 : p.row(now) > 0 ? (r >= p.row(now) ? SIGN : 0) : r < p.row(now) ? -SIGN : 0);
    w.y = y + 72 - p.down(Math.min(...p.rows));
    for (const s of p.nodes) at.set(s, { x: X[col.get(s)], y: w.y + p.down(p.row(s)) });
    y = w.y + p.down(Math.max(...p.rows)) + 94;
  }
  const H = y + 6;

  const went = (a, b) => (a.done || a.dropped) && (b.done || b.now || b.dropped);
  // Goes from one row to another in a lane: half a turn, straight up or down, and half a turn back.
  const change = (x, y0, y1) => {
    if (y0 === y1) return [];
    const half = Math.sign(y1 - y0) * ROW / 2;
    return [[x - TURN / 2, y0, x, y0 + half], [x, y0 + half, x, y1 - half], [x, y1 - half, x + TURN / 2, y1]].filter(([a, b, c, d]) => a !== c || b !== d);
  };
  const drawn = [];
  const link = (a, b, w, gap, x1, y1, did, quiet, lane) => {
    const p = plans.get(whyOf.get(a));
    const rowY = (r) => whyOf.get(a).y + p.down(r);
    const { x, y: y0 } = at.get(a);
    const track = rowY(p.rowAt(a, gap));
    const lines = [];
    const run = (xa, xb, yy) => { if (xb > xa) lines.push([xa, yy, xb, yy]); };
    let start = x;
    if (track !== y0) {
      const g = col.get(a) + 1, lx = laneX(g, p.lanes[g].indexOf(a.id));
      run(x, lx - TURN / 2, y0);
      lines.push(...change(lx, y0, track));
      start = lx + TURN / 2;
    }
    if (track === y1) run(start, x1, y1);
    else {
      const lx = laneX(gap, lane);
      run(start, lx - TURN / 2, track);
      lines.push(...change(lx, track, y1));
      run(lx + TURN / 2, x1, y1);
    }
    drawn.push({ from: a, to: b ?? w, kind: did ? (quiet ? 'did q' : 'did') : 'will', lines });
  };
  for (const w of whys) {
    const p = plans.get(w);
    for (const s of p.nodes) {
      const g = col.get(s), before = p.from.get(s);
      const did = (b) => (s.knot ? s.to.some((t) => went(b, t)) : b.knot ? p.from.get(b).every((q) => went(q, s)) : went(b, s));
      for (const b of before) link(b, s, w, g, at.get(s).x, at.get(s).y, did(b), s.dropped, p.lanes[g].indexOf(keyOf(before)));
    }
    const all = w.stops.every((q) => q.done || q.dropped);
    for (const s of p.tips) link(s, null, w, cols, endX, w.y, all, false, p.lanes[cols].indexOf(keyOf(p.tips)));
  }
  // A stop that also helps another why.
  visits.forEach(([b, s], i) => {
    const g = col.get(s);
    link(b, s, whyOf.get(s), g, at.get(s).x, at.get(s).y, b.done, true, own[g] + visits.slice(0, i).filter(([, o]) => col.get(o) === g).length);
  });

  // Every link from one stop to the next, with all the lines it runs along, so a front end can light it up.
  const links = drawn.filter((l) => !l.from.knot).flatMap((l) => (l.to.knot
    ? drawn.filter((n) => n.from === l.to).map((n) => ({ from: l.from.id, to: n.to.id, kind: l.kind === 'will' ? 'will' : n.kind, lines: [...l.lines, ...n.lines] }))
    : [{ from: l.from.id, to: l.to.stops ? `why:${l.to.id}` : l.to.id, kind: l.kind, lines: l.lines }]));

  const parts = tidy(drawn); // every line as plain numbers, for a front end that draws them itself
  let lines = '';
  for (const k of ['will', 'did q', 'did']) {
    const d = parts.filter((l) => l.kind === k).map((l) => `M${l.x0} ${l.y0}L${l.x1} ${l.y1}`).join('');
    if (d) lines += `<path class="${k}" d="${d}"/>`;
  }

  let marks = '';
  for (const w of whys) {
    for (const s of w.stops) {
      const { x, y: sy } = at.get(s);
      // The see-through box is what a click lands on, so the name counts as part of the stop.
      marks += `<g class="stop" data-id="${s.id}"><rect class="hit" x="${x - 66}" y="${sy - 22}" width="132" height="${s.now ? 84 : 72}"/>`;
      const name = wrap(s.name, 16);
      if (s.now) {
        marks += `<circle cx="${x}" cy="${sy}" r="25" fill="url(#tone)"/><circle cx="${x}" cy="${sy}" r="11" class="sn"/><path class="tie" d="M${x} ${sy - 27}V${sy - 35}"/><rect x="${x - 47}" y="${sy - 60}" width="94" height="25" fill="${BG}"/><rect x="${x - 47}" y="${sy - 60}" width="94" height="25" fill="url(#tone)" stroke="${INK}" stroke-width="1.5"/>${text('k h', x, sy - 42.5, ['You are here'])}${text(`k${maybe(s)}`, x, sy + 42, name)}</g>`;
        continue;
      }
      if (s.dropped) marks += `<circle cx="${x}" cy="${sy}" r="9" fill="${BG}"/><path class="x" d="M${x - 4.5} ${sy - 4.5}l9 9M${x + 4.5} ${sy - 4.5}l-9 9"/>`;
      else marks += `<circle cx="${x}" cy="${sy}" r="6" class="${s.done ? 'sd' : 'sf'}"/>`;
      marks += text(`${s.done ? 'k' : 'f'}${maybe(s)}`, x, sy + 28, name);
      marks += '</g>';
    }
    const reached = w.stops.every((s) => s.done || s.dropped); // the end state stays hollow until its path is complete
    const title = wrap(w.name, 28);
    const reason = w.reason ? wrap(`“${w.reason}”`, 40).slice(0, 3) : [];
    marks += `<g class="end" data-why="${w.id}"><rect class="hit" x="${endX - 22}" y="${w.y - 28}" width="340" height="78"/><circle cx="${endX}" cy="${w.y}" r="12" class="st"/>${reached ? `<circle cx="${endX}" cy="${w.y}" r="7.5" fill="${INK}"/>` : ''}${text(`w${maybe(w)}`, endX + 30, w.y - 3 - (title.length - 1) * 22, title, 22)}${text('r', endX + 30, w.y + 19, reason, 19)}</g>`;
  }

  const foot = [];
  if (mixed) foot.push('<i>Slanted names are suggestions.</i>');
  else if (names.some((n) => n.suggested)) foot.push('The names of the stops are suggestions.');
  if (names.some((s) => s.dropped)) foot.push('× is something we tried and dropped.');

  const svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><pattern id="tone" width="4" height="4" patternUnits="userSpaceOnUse"><image id="ti" width="4" height="4" style="image-rendering:pixelated"/></pattern></defs>${lines}${marks}</svg>`;
  // The same map without any drawing: where each stop and end state sits, and the lines between them.
  // Lines are 'did' (finished), 'did q' (finished or dropped, and quieter) or 'will' (ahead).
  const geometry = { W, H, stops: Object.fromEntries([...at].filter(([s]) => !s.knot).map(([s, p]) => [s.id, { x: p.x, y: p.y }])), ends: Object.fromEntries(whys.map((w) => [w.id, { x: endX, y: w.y }])), lines: parts, links };
  return { W, H, svg, foot, geometry };
}

export const css = `svg{display:block}
text{font:500 13.5px F,sans-serif;text-anchor:middle}.k{fill:${INK}}.f{fill:${DIM};font-weight:400}.h{paint-order:stroke;stroke:${BG};stroke-width:4px}
.w,.r{text-anchor:start}.w{font-size:18px;fill:${INK}}.r{fill:${DIM};font-weight:400;font-size:14px}.maybe,i{font-style:italic;font-weight:400}
path{fill:none;stroke-linejoin:round;stroke-linecap:round}.did{stroke:${INK};stroke-width:1.8}.did.q{stroke:${MID};stroke-width:1.5}.will{stroke:${FRAME};stroke-width:1.05;stroke-dasharray:3 4}.x{stroke:${MID};stroke-width:1.5}.tie{stroke:${DIM};stroke-dasharray:2 4;stroke-width:1.2}
.st{fill:${BG};stroke:${INK};stroke-width:1.5}.sn{fill:${BG};stroke:${INK};stroke-width:2.5}.sd{fill:${INK};stroke:${INK};stroke-width:1.5}.sf{fill:${BG};stroke:${FRAME};stroke-width:1.2}
.hit{fill:none;pointer-events:all}`;
