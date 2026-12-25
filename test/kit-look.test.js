'use strict';
// The suite look: the served page carries the kit's tokens, the Dash accent, the dash alias sheet and the
// theme boot inline (no asset URL to go stale), sets data-app="dash", and defines no palette of its own.
// The kit's safety headers are on every answer.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const net = require('node:net');

const root = path.join(__dirname, '..');

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer(); s.once('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

test('the page source has the kit marker, data-app="dash" and no palette', () => {
  const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
  assert.match(html, /<html lang="en" data-app="dash">/);
  assert.match(html, /<!-- octopus-kit -->/);
  const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(style, /:root\s*\{/);
  assert.doesNotMatch(style, /#[0-9a-fA-F]{3,8}\b|rgba?\(/);
});

test('the served page has the kit inline, and the safety headers are set', async () => {
  const port = await freePort();
  const child = spawn(process.execPath, ['index.js'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  try {
    let res;
    for (let i = 0; i < 50; i++) {
      try { res = await fetch(`http://127.0.0.1:${port}/`); break; } catch { await new Promise(r => setTimeout(r, 100)); }
    }
    assert.ok(res, 'server did not start');
    const html = await res.text();
    assert.doesNotMatch(html, /<!-- octopus-kit -->/);
    assert.match(html, /octopus_prefs/, 'theme boot');
    assert.match(html, /--o-bg:/, 'kit tokens');
    assert.match(html, /\[data-app="dash"\]/, 'Dash accent');
    assert.match(html, /--green: var\(--o-success\)/, 'dash alias sheet');
    assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff');
    assert.strictEqual(res.headers.get('x-frame-options'), 'DENY');
    assert.strictEqual(res.headers.get('x-powered-by'), null);
  } finally { child.kill(); }
});
