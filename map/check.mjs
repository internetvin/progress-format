// node map/check.mjs [file ...]   Says whether a progress file fits the format, and which names need another look.
import { readFileSync } from 'node:fs';
import { parse } from './facts.mjs';
import { soundsFinished } from './names.mjs';

const files = process.argv.slice(2);
if (!files.length) files.push('PROGRESS.md');
for (const f of files) {
  const read = parse(readFileSync(f, 'utf8'));
  const problems = [...read.problems, ...read.badTalks, ...read.badArchive];
  console.log(problems.length ? `${f} doesn't fit the format:\n  ${problems.join('\n  ')}` : `${f} fits the format.`);
  const names = soundsFinished(read.whys);
  if (names.length) console.log(`${f} has names to change before you save:\n  ${names.join('\n  ')}\n  If a name already starts with what's to do, add that word to map/names.mjs.`);
  if (problems.length || names.length) process.exitCode = 1;
}
