// node map/draw.mjs <progress file> <picture, without .png>
// Draws the map from the facts in the file. The same facts always give the same map.
// If the file breaks the format, the last good facts stay on the map, with a note on it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from './facts.mjs';
import { BG, INK, DIM, TONE, css, drawing, esc, halftone } from './layout.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const font = (f) => readFileSync(join(here, 'fonts', f)).toString('base64');

export function page(facts, { note = '' } = {}) {
  const { W, svg, foot } = drawing(facts);
  return { W, html: `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:F;font-weight:400;src:url(data:font/woff2;base64,${font('inter-latin-400-normal.woff2')})}
@font-face{font-family:F;font-weight:500;src:url(data:font/woff2;base64,${font('inter-latin-500-normal.woff2')})}
@font-face{font-family:F;font-weight:400;font-style:italic;src:url(data:font/woff2;base64,${font('inter-latin-400-italic.woff2')})}
body{margin:0;width:${W}px;background:${BG};color:${DIM};font:400 14px/1.5 F,sans-serif}${css}
footer{padding:0 40px 26px}footer div{margin-top:6px}footer i{font-style:italic}
.note{padding:12px 40px;background:${INK};color:${BG};font-weight:500}
</style>${note ? `<div class="note">${esc(note)}</div>` : ''}
${svg}
${foot.length ? `<footer>${foot.map((f) => `<div>${f}</div>`).join('')}</footer>` : ''}
<script>document.getElementById('ti').setAttribute('href',(${halftone})(...${JSON.stringify(TONE)}).toDataURL())</script>` };
}

function chrome() {
  const places = [process.env.CHROME, '/usr/bin/google-chrome', '/opt/pw-browsers/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const found = places.find((p) => p && existsSync(p));
  if (!found) throw new Error('No Chrome found. Set CHROME to its path.');
  return found;
}

function shoot({ W, html }, out) {
  const dir = mkdtempSync(join(tmpdir(), 'map-'));
  try {
    const file = join(dir, 'map.html');
    const run = (h, ...args) => execFileSync(chrome(), ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${W},${h}`, ...args, `file://${file}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 });
    // Measure the page first, so that the picture is exactly as tall as the map.
    writeFileSync(file, `${html}<script>document.fonts.ready.then(()=>{document.title='h'+document.documentElement.scrollHeight})</script>`);
    const tall = run(400, '--virtual-time-budget=2000', '--dump-dom').match(/<title>h(\d+)/);
    if (!tall) throw new Error('Could not measure the map.');
    writeFileSync(file, html);
    run(Number(tall[1]), `--screenshot=${resolve(out)}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function lastGood(file) {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8' });
  for (const id of git('log', '--format=%H', '--', file).split('\n').filter(Boolean)) {
    try {
      const facts = parse(git('show', `${id}:${file}`));
      if (!facts.problems.length) return facts;
    } catch { /* the file didn't exist in that version */ }
  }
  return null;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, out] = process.argv.slice(2);
  let facts = parse(readFileSync(file, 'utf8'));
  let note = '';
  if (facts.problems.length) {
    console.log(`${file} doesn't fit the format:\n  ${facts.problems.join('\n  ')}`);
    facts = lastGood(file);
    if (!facts) process.exit(1);
    note = 'An agent’s last change didn’t fit, so this is the map from before it.';
  }
  shoot(page(facts, { note }), `${out}.png`);
  console.log(`Drew ${out}`);
}
