// Rebuilds bookmarklet.txt and install.html from presenter.js.
// Usage (from this folder): node build.js
const fs = require('fs');
const path = require('path');
const dir = __dirname;

const code = fs.readFileSync(path.join(dir, 'presenter.js'), 'utf8').replace(/^\/\*[\s\S]*?\*\/\n/, '')
  .replace('/* @include logos.js */', () => fs.readFileSync(path.join(dir, 'logos.js'), 'utf8'));
const flat = code.replace(/\n\s*\/\/[^\n]*/g, '\n').replace(/\n\s+/g, '\n');
new Function(flat); // throws if the script has a syntax error

const bm = 'javascript:' + encodeURIComponent(flat);
fs.writeFileSync(path.join(dir, 'bookmarklet.txt'), bm + '\n');

const htmlPath = path.join(dir, 'install.html');
const html = fs.readFileSync(htmlPath, 'utf8').replace(/href=.*?;<\/script>/s, 'href=' + JSON.stringify(bm) + ';</script>');
fs.writeFileSync(htmlPath, html);

if (process.argv[2]) fs.writeFileSync(process.argv[2], flat); // optional: plain copy for testing
console.log(`Rebuilt bookmarklet (${bm.length} chars) and install.html`);
