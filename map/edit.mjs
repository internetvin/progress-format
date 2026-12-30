// node map/edit.mjs archive|restore|delete <id> [file]   Only when the person whose file it is asks for it.
//
// archive  takes an outcome off the map and keeps all of it in the file.
// restore  puts it back.
// delete   takes it out of the file for good. Older versions of the file still have it.
//
// Each edit takes the file's text and gives back the new text, or throws and changes nothing. FORMAT.md has the steps.
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HEADING, WORD, parse } from './facts.mjs';

const at = (lines, marker) => lines.findIndex((l) => l.trim() === `<!-- ${marker} -->`);
const headed = (l) => l.match(HEADING)?.[2]; // the id in a heading
const isWhy = (l, id) => headed(l) === id;
const idOf = (l) => l.match(/^- \[[ x>-]\] ([a-z]+\d+) /)?.[1];
const idsIn = (block) => block.map(idOf).filter(Boolean);
const afterOf = (l) => l.match(/ \| after ([^|]+?)(?= \||\s*$)/)?.[1].split(/\s+/).filter((id) => id !== 'start') ?? [];
const withAfter = (l, ids) => l.replace(/ \| after [^|]+?(?= \||\s*$)/, ` | after ${ids.join(' ') || 'start'}`);
const older = (a, b) => a.length - b.length || (a < b ? -1 : 1);

// The lines of an outcome: from its heading to the next heading or marker.
function span(lines, id) {
  const from = lines.findIndex((l) => isWhy(l, id));
  if (from < 0) return null;
  let to = from + 1;
  while (to < lines.length && !/^(## |<!-- )/.test(lines[to])) to++;
  return [from, to];
}

function takeOut(lines, id) {
  const [from, to] = span(lines, id);
  const block = lines.splice(from, to - from);
  while (!block.at(-1).trim()) block.pop();
  return block;
}

// The archive starts out missing. It goes after the conversations, or after the facts if there are none.
function archiveEnd(lines) {
  if (at(lines, 'archived') < 0) {
    const end = Math.max(at(lines, 'end of facts'), at(lines, 'end of conversations'));
    lines.splice(end + 1, 0, '', '<!-- archived -->', '<!-- end of archived -->');
  }
  return at(lines, 'end of archived');
}

function open(text, id) {
  const read = parse(text);
  if (read.problems.length || read.badArchive.length) throw new Error('The file has a problem to fix first. Run node map/check.mjs.');
  const place = read.whys.some((w) => w.id === id) ? 'map' : read.archived.some((w) => w.id === id) ? 'archive' : null;
  if (!place) throw new Error(`There is no ${WORD} ${id}.`);
  if (place === 'map' && read.whys.length === 1) throw new Error(`This is the only ${WORD} on the map, so it has to stay.`);
  return { lines: text.split('\n'), place };
}

function finish(lines) {
  const text = lines.join('\n');
  const { problems, badArchive } = parse(text);
  if (problems.length || badArchive.length) throw new Error(`That would break the file:\n  ${[...problems, ...badArchive].join('\n  ')}`);
  return text;
}

// Stops on the map can't wait for a stop in the archive, so those links are cut.
// Each one is kept with the archived outcome it came from, as "- c4 | after b4".
function cutLinks(lines, gone) {
  const facts = [at(lines, 'facts'), at(lines, 'end of facts')];
  const cut = [];
  for (let i = facts[0]; i < facts[1]; i++) {
    if (!idOf(lines[i])) continue;
    const ids = afterOf(lines[i]);
    const lost = ids.filter((x) => gone.has(x));
    if (!lost.length) continue;
    lines[i] = withAfter(lines[i], ids.filter((x) => !gone.has(x)));
    cut.push([idOf(lines[i]), lost]);
  }
  return cut;
}

export function archive(text, id) {
  const { lines, place } = open(text, id);
  if (place === 'archive') return text;
  const block = takeOut(lines, id);
  const cut = cutLinks(lines, new Set(idsIn(block)));
  lines.splice(archiveEnd(lines), 0, '', ...block, ...cut.map(([to, from]) => `- ${to} | after ${from.join(' ')}`), '');
  return finish(tidy(lines));
}

export function restore(text, id) {
  const { lines, place } = open(text, id);
  if (place === 'map') return text;
  const block = takeOut(lines, id);
  const isCut = (l) => /^- [a-z]+\d+ \| after /.test(l);
  const back = block.filter(isCut);
  const facts = [at(lines, 'facts'), at(lines, 'end of facts')];
  let to = lines.findIndex((l, i) => i > facts[0] && i < facts[1] && (/^## Parked/.test(l) || (headed(l) && older(headed(l), id) > 0)));
  if (to < 0) to = facts[1];
  lines.splice(to, 0, ...block.filter((l) => !isCut(l)), '');
  // Its own stops may come after stops that are in the archive now. Those links wait there.
  const start = at(lines, 'archived');
  for (const other of lines.slice(start).map(headed).filter(Boolean)) {
    const [from, end] = span(lines, other);
    const cut = cutLinks(lines, new Set(idsIn(lines.slice(from, end))));
    let last = end;
    while (!lines[last - 1].trim()) last--;
    lines.splice(last, 0, ...cut.map(([s, ids]) => `- ${s} | after ${ids.join(' ')}`));
  }
  // Put back the links that were cut, one at a time. One that no longer fits is left out.
  for (const l of back) for (const from of afterOf(l)) {
    const i = lines.findIndex((x) => idOf(x) === l.match(/^- (\S+)/)[1]);
    if (i < 0) continue;
    const was = lines[i];
    lines[i] = withAfter(was, [...new Set([...afterOf(was), from])]);
    if (parse(lines.join('\n')).problems.length) lines[i] = was;
  }
  return finish(tidy(lines));
}

export function remove(text, id) {
  const { lines } = open(text, id);
  const gone = new Set(idsIn(takeOut(lines, id)));
  const keep = (ids) => ids.filter((x) => !gone.has(x));
  let inTalks = false;
  const left = lines.flatMap((l) => {
    if (l.trim() === '<!-- conversations -->') inTalks = true;
    if (l.trim() === '<!-- end of conversations -->') inTalks = false;
    if (idOf(l)) return afterOf(l).some((x) => gone.has(x)) ? [withAfter(l, keep(afterOf(l)))] : [l];
    const cut = l.match(/^- ([a-z]+\d+) \| after /);
    const talk = inTalks && l.match(/^- ([a-z\d ]+?)( \| .*)$/);
    if (cut && !inTalks) return gone.has(cut[1]) ? [] : [l];
    if (talk) { const ids = talk[1].split(/\s+/); return !ids.some((x) => gone.has(x)) ? [l] : keep(ids).length ? [`- ${keep(ids).join(' ')}${talk[2]}`] : []; }
    return [l];
  });
  // Its letter is never used again.
  archiveEnd(left);
  const top = at(left, 'archived') + 1;
  const list = left.findIndex((l) => l.startsWith('Deleted: '));
  if (list > 0) left[list] = `${left[list].trimEnd()} ${id}`;
  else left.splice(top, 0, `Deleted: ${id}`, '');
  return finish(tidy(left));
}

// No two blank lines in a row in the facts or the archive, and none left at the end of either.
function tidy(lines) {
  let inside = false;
  return lines.filter((l, i) => {
    if (/^<!-- (facts|archived) -->/.test(l)) inside = true;
    if (/^<!-- end of /.test(l)) inside = false;
    return !(inside && !l.trim() && !lines[i + 1]?.trim());
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, id, file = 'PROGRESS.md'] = process.argv.slice(2);
  const edit = { archive, restore, delete: remove }[what];
  if (!edit || !id) { console.error('Use: node map/edit.mjs archive|restore|delete <id> [file]'); process.exit(2); }
  try {
    writeFileSync(file, edit(readFileSync(file, 'utf8'), id));
    console.log(`${{ archive: 'Archived', restore: 'Brought back', delete: 'Deleted' }[what]} ${WORD} ${id} in ${file}.`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
