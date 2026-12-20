// Builds the static Vercel deployment bundle in dist/ (prototype/ + content/designs + content/pages-html).
// Resolves the local Windows junction prototype/content and adds a content hash (?v=...) to CSS/JS assets
// so mobile browsers never get stuck on cached styles or scripts after a deploy.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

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

// Compute short content hash across CSS/JS assets for cache-busting on Vercel
const hash = crypto.createHash('sha256');
for (const f of ['style.css', 'layout.js', 'ski-config.js', 'ski-3d.js']) {
  const p = path.join(dist, f);
  if (fs.existsSync(p)) hash.update(fs.readFileSync(p));
}
const v = hash.digest('hex').slice(0, 8);

// Hash each media file independently so CSS/JS edits NEVER bust cache on 11 MB of unchanged hero videos!
const mediaDir = path.join(dist, 'media');
const mediaHash = (name) => {
  const fp = path.join(mediaDir, name);
  if (!fs.existsSync(fp)) return null;
  return crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex').slice(0, 8);
};
const posterHash = mediaHash('hero-poster.jpg');
const webmHash = mediaHash('hero.webm');
const reelClips = ['hero.mp4', 'hero-2.mp4', 'hero-3.mp4']
  .map((name) => { const h = mediaHash(name); return h ? `media/${name}?v=${h}` : null; })
  .filter(Boolean);

for (const f of fs.readdirSync(dist)) {
  if (f.endsWith('.html')) {
    const p = path.join(dist, f);
    let s = fs.readFileSync(p, 'utf8');
    s = s.replace(/(href|src)="(style\.css|layout\.js|ski-config\.js)"/g, `$1="$2?v=${v}"`);
    if (f === 'index.html') {
      s = s.replace(/media\/(spot-[a-z0-9-]+\.jpg)(?!\?v=)/g, (m, n) => {
        const h = mediaHash(n);
        return h ? `media/${n}?v=${h}` : m;
      });
    }
    if (f === 'index.html' && s.includes('<!-- HERO_VIDEO_SOURCES -->')) {
      const srcs = [
        webmHash ? `<source src="media/hero.webm?v=${webmHash}" type="video/webm">` : '',
        reelClips[0] ? `<source src="${reelClips[0]}" type="video/mp4">` : '',
      ].filter(Boolean).join('');
      const attrs = [
        'preload="auto"',
        posterHash ? `poster="media/hero-poster.jpg?v=${posterHash}"` : '',
        reelClips.length > 1 ? `data-reel="${reelClips.join(',')}"` : '',
      ].filter(Boolean).join(' ');
      s = s.replace('preload="metadata"', attrs);
      s = s.replace('<!-- HERO_VIDEO_SOURCES -->', srcs);
    }
    fs.writeFileSync(p, s, 'utf8');
  }
}
const cfgPath = path.join(dist, 'ski-config.js');
if (fs.existsSync(cfgPath)) {
  const s = fs.readFileSync(cfgPath, 'utf8').replace(/import\('\.\/ski-3d\.js'\)/g, `import('./ski-3d.js?v=${v}')`);
  fs.writeFileSync(cfgPath, s, 'utf8');
}

console.log(`ok: dist/ built for Vercel (assets v=${v})`);
