// Runs the self-checks of both configurators and verifies that their <pure> blocks are identical (the theme's is indented):
//   node scripts/check-pure.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const block = (file, indent) => {
  const s = fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
  const m = s.match(/\/\/ <pure>[^\n]*\n([\s\S]*?)\n\s*\/\/ <\/pure>/);
  if (!m) throw new Error(`${file}: no <pure> block`);
  return m[1].split('\n').map((l) => (indent ? l.replace(/^ {2}/, '') : l)).join('\n');
};
const files = ['prototype/ski-config.js', 'theme/assets/odzzi-ski-config.js'];
const blocks = files.map((f, i) => block(f, i === 1));
if (blocks[0] !== blocks[1]) { console.error('pure blocks differ'); process.exit(1); }

let failed = 0;
const origAssert = console.assert;
console.assert = (ok, ...a) => { if (!ok) { failed++; console.error('ASSERT', ...a); } };
let n = 0;
console.assert = ((inner) => (ok, ...a) => { n++; inner(ok, ...a); })(console.assert);
for (const f of files.keys()) new Function(blocks[f])();
console.assert = origAssert;

// every design of content/designs renders to a pattern without leftover variables
const designs = require(path.join(root, 'content/designs/designs.json'));
const fn = new Function(`${blocks[0]}\nreturn designPattern;`)();
for (const d of designs) {
  const svg = fs.readFileSync(path.join(root, 'content/designs', d.file), 'utf8');
  const p = fn('x', svg, d.tile, Object.values(d.palette));
  if (/var\(|<svg/.test(p) || !p.includes(d.palette.c2)) { failed++; console.error('design pattern broken:', d.id); }
}
console.log(`${failed ? 'FAILED' : 'ok'}: pure blocks identical, ${n} asserts (both files), ${designs.length} designs`);
process.exit(failed ? 1 : 0);
