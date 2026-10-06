// LOCAL ONLY. Rebuilds the configure page and copies it into the Leapfrog demo builder app
// (frankieone/internal-leapfrog-demo-builder, served at leapfrog-demo-builder.internal.frankie.one).
// Usage: node sync-app.mjs [path to the app repo]
// Then, in the app repo: commit content/configure.html on a branch and open a PR; it deploys on merge.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(process.argv[2] || path.join(dir, '../../../../internal-leapfrog-demo-builder'));
const dest = path.join(app, 'content', 'configure.html');
if (!fs.existsSync(path.join(app, 'app', 'route.ts'))) {
  console.error(`No demo builder app at ${app}. Clone frankieone/internal-leapfrog-demo-builder there, or pass its path.`);
  process.exit(1);
}
execFileSync(process.execPath, [path.join(dir, 'build.js')], { cwd: dir, stdio: 'inherit' });
const html = fs.readFileSync(path.join(dir, 'configure.html'), 'utf8');
if (/api[_-]?key|X-Frankie-CustomerID/i.test(html)) { console.error('The page mentions an API key header: not copying it.'); process.exit(1); }
const same = fs.existsSync(dest) && fs.readFileSync(dest, 'utf8') === html;
fs.writeFileSync(dest, html);
console.log(same ? 'The app already has this build.' : `Copied the configure page (${Math.round(html.length / 1024)} KB) to ${dest}`);
