// Builds the static Vercel deployment bundle in dist/ (prototype/ + content/designs + content/pages-html).
// Resolves the local Windows junction prototype/content so Vercel (Linux) serves every asset cleanly at "/".
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const proto = path.join(root, 'prototype');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

function copyDir(src, dst, skipNames = new Set()) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (skipNames.has(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

// Copy prototype files (skip local 'content' junction)
copyDir(proto, dist, new Set(['content']));

// Copy real content subdirectories needed by the site
copyDir(path.join(root, 'content', 'designs'), path.join(dist, 'content', 'designs'));
copyDir(path.join(root, 'content', 'pages-html'), path.join(dist, 'content', 'pages-html'));

console.log('ok: dist/ built for Vercel');
