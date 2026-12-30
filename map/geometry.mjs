// node map/geometry.mjs [file]   Prints where everything on the map goes, as JSON, to check another front end against.
import { readFileSync } from 'node:fs';
import { parse } from './facts.mjs';
import { drawing } from './layout.mjs';

const { problems, ...facts } = parse(readFileSync(process.argv[2] ?? 'PROGRESS.md', 'utf8'));
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(JSON.stringify(drawing(facts).geometry, null, 1));
