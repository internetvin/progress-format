// Reads the progress file and lists everything in it that breaks the format.
// What people call the end of a path, and the words a heading can start with: "## Outcome a: ..." or, in older files, "## Why a: ...".
// To change the word, change it here, add it to the headings, and let every reader learn it before the file uses it.
export const WORD = 'outcome';
export const HEADING = /^## (Outcome|Why) ([a-z]+): (.+?)\s*$/;
export const MAX_NAME = 32;
export const MAX_WHY = 80;
export const MAX_REASON = 90;

function readName(raw, line, problems, max = MAX_NAME) {
  const suggested = /\s*\(suggested\)$/.test(raw);
  const name = raw.replace(/\s*\(suggested\)$/, '').trim();
  const bad = (why) => problems.push(`line ${line}: "${name}" ${why}`);
  if (!name) problems.push(`line ${line}: a name is missing`);
  if (name.length > max) bad(`is ${name.length} characters; use at most ${max}`);
  if (/[.!:;]$/.test(name)) bad('reads like a sentence; drop the punctuation at the end');
  if (/%|\bpercent\b/i.test(name)) bad('has a percentage');
  if (/https?:|[`*_<>[\]]/.test(name)) bad('has a link or formatting in it; use plain words');
  return { name, suggested, line };
}

function realDate(s) {
  const d = new Date(`${s}T00:00:00Z`);
  return /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(+d) && d.toISOString().startsWith(s);
}

function readStop(raw, line, problems) {
  const m = raw.match(/^- \[([ x>-])\] ([a-z]+\d+) (.+)$/);
  if (!m) return null;
  const [name, ...fields] = m[3].split(' | ').map((f) => f.trim());
  const stop = { ...readName(name, line, problems), id: m[2], done: m[1] === 'x', now: m[1] === '>', dropped: m[1] === '-', after: null, from: [] };
  const bad = (why) => problems.push(`line ${line}: ${stop.id} ${why}`);
  for (const field of fields) {
    const [, key, value] = field.match(/^(after|done|dropped|proof) (.+)$/) ?? [];
    if (!key) { bad(`has a part that doesn't fit: "${field.slice(0, 50)}"`); continue; }
    if (key === 'done' || key === 'dropped') {
      if (!realDate(value)) bad(`needs a date like 2026-12-22 after "${key}", not "${value}"`);
      if (stop.date) bad('has two dates');
      stop.date = value;
      stop.dated = key;
    } else if (stop[key]) bad(`has "${key}" twice`);
    else stop[key] = key === 'after' ? value.split(/\s+/) : value;
  }
  if (!stop.after) bad('needs "after" with the id of the stop before it, or "after start"');
  if (stop.done || stop.dropped) {
    const [state, key] = stop.done ? ['ticked', 'done'] : ['dropped', 'dropped'];
    if (stop.dated !== key) bad(`is ${state}, so it needs "${key}" with a date`);
    if (!stop.proof || !/^https:\/\/\S+$|^[^\s"|][^"|]{0,39} said ".+"$/.test(stop.proof)) bad(`is ${state}, so it needs "proof" with a link, or a name and their words, like Sam said "..."`);
  } else if (stop.date || stop.proof) bad('has a date or proof but is still open');
  return stop;
}

// One conversation: "- b5 | 2026-12-23 | Grok | Garage air | What it did | https://..."
export const TALK_LINK = /^(?:https|grokbot|cursor|slack|linear|notion|obsidian):\/\/\S+$/;
function readTalk(raw, line, bad) {
  const [ids, date, app, name, did, link, ...extra] = raw.replace(/^- /, '').split(' | ').map((f) => f.trim());
  const say = (why) => bad.push(`line ${line}: ${why}`);
  const before = bad.length;
  if (!raw.startsWith('- ') || !did || extra.length) say('a conversation needs stop ids, a date, the app, its name and what it did, then a link if there is one, with " | " between them');
  else {
    if (!realDate(date)) say(`a conversation needs a date like 2026-12-22, not "${date}"`);
    for (const [what, value, max] of [['app', app, 24], ['name', name, 60], ['part about what it did', did, 100]]) {
      if (!value) say(`the conversation's ${what} is missing`);
      if (value.length > max) say(`the conversation's ${what} is ${value.length} characters; use at most ${max}`);
    }
    if (link !== undefined && !TALK_LINK.test(link)) say('the last part of a conversation is its link (https:// or a supported app link like grokbot://); leave it out if there is none');
  }
  return bad.length > before ? null : { ids: ids.split(/\s+/), date, app, name: name === 'unnamed' ? null : name, did, link: link ?? null, line };
}

// `problems` stop a map from being drawn. `badTalks` and `badArchive` don't: they're about what isn't on the map.
export function parse(text) {
  const problems = [];
  const whys = [];
  const parked = [];
  let section = null;
  let inFacts = false;
  let inTalks = false;
  let talks = [];
  const badTalks = [];
  let sawFacts = false;
  let inArchive = false;
  const archived = []; // whys that were set aside, each with the links it had from other whys
  let deleted = []; // ids of whys that are gone for good
  const badArchive = [];

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = i + 1;
    if (raw.trim() === '<!-- facts -->') { inFacts = true; sawFacts = true; return; }
    if (raw.trim() === '<!-- end of facts -->') { inFacts = false; return; }
    if (raw.trim() === '<!-- conversations -->') { inTalks = true; return; }
    if (raw.trim() === '<!-- end of conversations -->') { inTalks = false; return; }
    if (raw.trim() === '<!-- archived -->') { inArchive = true; section = null; return; }
    if (raw.trim() === '<!-- end of archived -->') { inArchive = false; return; }
    if (inArchive && !inFacts && raw.trim()) {
      const why = raw.match(HEADING);
      const gone = !section && raw.match(/^Deleted: ([a-z]+(?: [a-z]+)*)\s*$/);
      const cut = section && raw.match(/^- ([a-z]+\d+) \| after ((?:[a-z]+\d+)(?: [a-z]+\d+)*)\s*$/);
      const stop = section && readStop(raw.trimEnd(), line, badArchive);
      if (why) archived.push(section = { ...readName(why[3], line, badArchive, MAX_WHY), id: why[2], word: why[1], reason: null, stops: [], cut: [] });
      else if (gone) deleted = gone[1].split(' ');
      else if (cut) section.cut.push({ id: cut[1], after: cut[2].split(' ') });
      else if (stop) section.stops.push(stop);
      else if (section && raw.startsWith('> ')) section.reason = raw.slice(2).trim();
      else badArchive.push(`line ${line}: this line doesn't fit the archive: "${raw.trim().slice(0, 60)}"`);
      return;
    }
    if (inTalks && !inFacts && raw.trim()) {
      const talk = readTalk(raw.trimEnd(), line, badTalks);
      if (talk) talks.push(talk);
      return;
    }
    if (!inFacts || !raw.trim()) return;

    const why = raw.match(HEADING);
    if (why) {
      section = { ...readName(why[3], line, problems, MAX_WHY), id: why[2], word: why[1], reason: null, stops: [] };
      if (whys.some((w) => w.id === section.id)) problems.push(`line ${line}: there are two ${WORD}s called ${section.id}`);
      whys.push(section);
      return;
    }
    if (/^## Parked\s*$/.test(raw)) { section = parked; return; }
    if (section && section !== parked && raw.startsWith('> ')) {
      if (section.reason) problems.push(`line ${line}: ${WORD} ${section.id} has more than one reason line`);
      section.reason = raw.slice(2).trim();
      if (section.reason.length > MAX_REASON) problems.push(`line ${line}: the reason is ${section.reason.length} characters; use a piece of what was said, at most ${MAX_REASON}`);
      return;
    }
    const stop = section && section !== parked && readStop(raw.trimEnd(), line, problems);
    if (stop) { section.stops.push(stop); return; }
    const idea = section === parked && raw.match(/^- (?!\[)(.+?)\s*$/);
    if (idea) { parked.push(readName(idea[1], line, problems)); return; }
    problems.push(`line ${line}: this line doesn't fit the format: "${raw.trim().slice(0, 60)}"`);
  });

  if (!sawFacts) problems.push('the "<!-- facts -->" line is missing');
  if (!whys.length) problems.push(`there is no ${WORD}`);
  const stops = whys.flatMap((w) => w.stops);
  const byId = new Map();
  for (const s of stops) {
    if (byId.has(s.id)) problems.push(`line ${s.line}: ${s.id} is already used by "${byId.get(s.id).name}"; pick a new id`);
    else byId.set(s.id, s);
  }
  for (const s of stops) {
    if (s.after?.length > 1 && s.after.includes('start')) problems.push(`line ${s.line}: ${s.id} has "start" next to other ids; use one or the other`);
    for (const id of s.after ?? []) {
      if (id === 'start') continue;
      if (!byId.has(id) || id === s.id) problems.push(`line ${s.line}: ${s.id} comes after ${id}, which isn't another stop here`);
      else s.from.push(byId.get(id));
    }
    const dead = s.from.find((b) => b.dropped);
    if (dead && !s.dropped) problems.push(`line ${s.line}: ${s.id} comes after ${dead.id}, which was dropped`);
    const early = s.from.find((b) => !b.done);
    if ((s.done || s.now) && early) problems.push(`line ${s.line}: ${s.id} is ${s.done ? 'ticked' : 'where we are'}, but ${early.id} before it isn't ticked`);
  }
  const seen = new Map();
  const loops = (s) => {
    if (seen.has(s)) return seen.get(s) === 'open';
    seen.set(s, 'open');
    const found = s.from.some(loops);
    seen.set(s, 'closed');
    return found;
  };
  if (stops.some(loops)) problems.push('the "after" parts go round in a circle');

  for (const w of whys) {
    if (!w.stops.some((s) => !s.dropped)) problems.push(`line ${w.line}: ${WORD} ${w.id} has no stops`);
    const here = w.stops.filter((s) => s.now).length;
    if (here > 1) problems.push(`${WORD} ${w.id} has ${here} stops marked [>]; mark one`);
  }
  // A why is in one place only, and nothing on the map waits for what isn't on it.
  const away = new Set();
  for (const w of archived) {
    if (whys.some((o) => o.id === w.id) || archived.some((o) => o !== w && o.id === w.id)) badArchive.push(`line ${w.line}: ${WORD} ${w.id} is in the file twice`);
    for (const s of w.stops) {
      if (byId.has(s.id) || away.has(s.id)) badArchive.push(`line ${s.line}: ${s.id} is already used by another stop`);
      away.add(s.id);
    }
  }
  for (const s of archived.flatMap((w) => w.stops)) for (const id of s.after ?? []) {
    if (id !== 'start' && !byId.has(id) && !away.has(id)) badArchive.push(`line ${s.line}: ${s.id} comes after ${id}, which isn't in the file`);
  }
  // Readers that only know one of the words would miss part of the map.
  const words = new Set([...whys, ...archived].map((w) => w.word));
  if (words.size > 1) badArchive.push(`the headings say both ${[...words].map((q) => `"${q}"`).join(' and ')}; use the one the other headings use`);
  for (const w of [...whys, ...archived]) if (deleted.includes(w.id)) badArchive.push(`line ${w.line}: ${WORD} ${w.id} was deleted; don't put it back or use its letter again`);

  talks = talks.filter((t) => {
    const lost = t.ids.filter((id) => !byId.has(id) && !away.has(id));
    if (lost.length) badTalks.push(`line ${t.line}: a conversation is about ${lost.join(' and ')}, which isn't a stop here`);
    return !lost.length;
  }).sort((a, b) => b.date.localeCompare(a.date)); // newest first; the same day keeps the file's order
  return { whys, parked, talks, archived, deleted, problems, badTalks, badArchive };
}
