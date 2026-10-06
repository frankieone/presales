// Rebuilds bookmarklet.txt and install.html from demo-pass.js. Usage (from this folder): node build.js [plain-copy-path]
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const fixes = fs.readFileSync(path.join(dir, 'fixes.js'), 'utf8').replace(/^\/\*[\s\S]*?\*\/\n/, '');
const code = fs.readFileSync(path.join(dir, 'demo-pass.js'), 'utf8').replace(/^\/\*[\s\S]*?\*\/\n/, '')
  .replace('/* @include fixes.js */', () => fixes);
const flat = code.replace(/\n\s*\/\/[^\n]*/g, '\n').replace(/ \/\/ [^\n'"`]*$/gm, '').replace(/\n\s+/g, '\n');
new Function(flat);
const bm = 'javascript:' + encodeURIComponent(flat);
fs.writeFileSync(path.join(dir, 'bookmarklet.txt'), bm + '\n');
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Demo Pass</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:640px;margin:48px auto;padding:0 16px;color:#0f172a}a.bm{display:inline-block;background:#16a34a;color:#fff;font-weight:700;padding:12px 20px;border-radius:10px;text-decoration:none}code{background:#f1f5f9;padding:1px 5px;border-radius:4px}</style></head><body>
<h1>Demo pass</h1>
<p>Drag this button to your bookmarks bar:</p>
<p><a class="bm" id="bm">✓ Demo pass</a></p>
<ol><li>Run the Daon capture as normal, then open the customer's entity in the UAT portal.</li>
<li>Click <b>✓ Demo pass</b>. The KYC check, workflow result and risk show as passed. The ID photo, selfie and OCR stay as captured.</li>
<li>Going back to the Entities list shows that customer as Passed too.</li>
<li>Click it again, or refresh, to switch it off. Nothing is saved.</li></ol>
<script>document.getElementById('bm').href=${JSON.stringify(bm)};</script></body></html>
`;
fs.writeFileSync(path.join(dir, 'install.html'), html);
if (process.argv[2]) fs.writeFileSync(process.argv[2], flat);
console.log(`Rebuilt bookmarklet (${bm.length} chars) and install.html`);
