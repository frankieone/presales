// Builds the on-rails demo bookmark from shell.js + ../demo-pass/fixes.js + ../presenter.js.
// Usage (from this folder): node build.js [plain-copy-path]
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const read = f => fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\/\*[\s\S]*?\*\/\n/, '');
// Same flattening as the other builds: drop full-line // comments and leading indentation.
const flatten = code => code.replace(/\n\s*\/\/[^\n]*/g, '\n').replace(/\n\s+/g, '\n');

const presenter = read('../presenter.js').replace('/* @include logos.js */', () => read('../logos.js'));
const fixes = read('../demo-pass/fixes.js');
const code = read('shell.js')
  .replace('/* @include fixes.js */', () => fixes)
  .replace('/* @include logos.js */', () => read('../logos.js')) // the shell's own copy (the presenter's is filled in above)
  .replace('/* @include fail-reasons.json */', () => fs.readFileSync(path.join(dir, 'fail-reasons.json'), 'utf8').trim())
  .replace('/* @include presenter.js */', () => presenter);
const built = new Date().toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const flat = flatten(code).replace('/*__BUILT__*/', built);
new Function(flat); // throws if the script has a syntax error

const bm = 'javascript:' + encodeURIComponent(flat);
fs.writeFileSync(path.join(dir, 'bookmarklet.txt'), bm + '\n');
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Leapfrog Demo</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:680px;margin:48px auto;padding:0 16px;color:#0f172a}a.bm{display:inline-block;background:#2f5bea;color:#fff;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none}kbd{background:#f1f5f9;border:1px solid #cbd5e1;border-radius:4px;padding:0 5px;font-size:13px}</style></head><body>
<h1>Leapfrog demo on rails</h1>
<p>Drag this button to your bookmarks bar:</p>
<p><a class="bm" id="bm">▶ Leapfrog demo</a></p>
<ol><li>Sign in to the UAT portal (Ask FrankieOne) and open any page.</li>
<li>Click <b>▶ Leapfrog demo</b>. It opens the workflow and starts the intro.</li>
<li>Press <kbd>→</kbd> to move through the story, <kbd>←</kbd> to go back. A clicker works too.</li>
<li><kbd>N</kbd> shows your speaker note for the current step. <kbd>H</kbd> hides the step bar.</li>
<li>An orange ring shows which button to press on that step.</li>
<li>Click the bookmark again to exit.</li></ol>
<script>document.getElementById('bm').href=${JSON.stringify(bm)};</script></body></html>
`;
fs.writeFileSync(path.join(dir, 'install.html'), html);

// configure.html: build a track (which stops to show) and drag a bookmark for it. The stop list (id, chapter,
// title, speaker note) is read from the ALL_STOPS block in shell.js, so the page always matches the shell.
const src = fs.readFileSync(path.join(dir, 'shell.js'), 'utf8');
const block = src.slice(src.indexOf('const ALL_STOPS = ['), src.indexOf('  ];', src.indexOf('const ALL_STOPS = [')));
const str = name => {
  const m = new RegExp(`${name}: '((?:[^'\\\\]|\\\\.)*)'`).exec(chunkNow);
  return m ? m[1].replace(/\\'/g, "'") : '';
};
let chunkNow = '';
const stops = block.split("{ id: '").slice(1).map(chunk => {
  chunkNow = "id: '" + chunk;
  return { id: str('id'), ch: str('ch'), title: str('title'), note: str('note') };
});
if (stops.length < 5 || stops.some(s => !s.id || !s.title)) throw new Error('Could not read the stops from shell.js');
const safe = v => JSON.stringify(v).replace(/</g, '\\u003c');
const page = fs.readFileSync(path.join(dir, 'configure.template.html'), 'utf8')
  .replace('/*__STOPS__*/[]', () => safe(stops))
  .replace('/*__CODE__*/""', () => safe(flat))
  .replace('/*__BUILT__*/', built)
  .replace('/*__PASS__*/""', () => {
    // The Demo pass bookmark, rebuilt first so the button is current.
    require('child_process').execFileSync(process.execPath, ['build.js'], { cwd: path.join(dir, '../demo-pass') });
    return safe(fs.readFileSync(path.join(dir, '../demo-pass/bookmarklet.txt'), 'utf8').trim());
  });
fs.writeFileSync(path.join(dir, 'configure.html'), page);
console.log(`Rebuilt configure.html (${stops.length} stops)`);
if (process.argv[2]) fs.writeFileSync(process.argv[2], flat);
console.log(`Rebuilt shell bookmarklet (${bm.length} chars) and install.html`);
