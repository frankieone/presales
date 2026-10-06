// Test helper (LOCAL ONLY): serves the built shell as plain JS so a browser can fetch and run it,
// exactly as the bookmark would. Rebuilds on each request. Usage: node serve-test.mjs [port]
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const port = +(process.argv[2] || 8765);
const out = path.join(dir, '.test-build.js');
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Private-Network': 'true',
  'Cache-Control': 'no-store',
};
http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  if (req.url.startsWith('/shell.js')) {
    execFileSync(process.execPath, [path.join(dir, 'build.js'), out], { cwd: dir });
    res.writeHead(200, { ...cors, 'Content-Type': 'text/javascript; charset=utf-8' });
    res.end(fs.readFileSync(out));
    return;
  }
  if (req.url.startsWith('/configure')) {
    // The configure page, freshly built, for testing it in a browser that can't open local files.
    execFileSync(process.execPath, [path.join(dir, 'build.js')], { cwd: dir });
    res.writeHead(200, { ...cors, 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(path.join(dir, 'configure.html')));
    return;
  }
  if (req.url.startsWith('/panel')) {
    // The IDV, Identity and AML step panels with their provider logos, built from presenter.js + logos.js.
    const root = path.join(dir, '..');
    const src = fs.readFileSync(path.join(root, 'presenter.js'), 'utf8');
    const logos = new Function(fs.readFileSync(path.join(root, 'logos.js'), 'utf8') + '; return VENDOR_LOGOS;')();
    const row = new Function('VENDOR_LOGOS', src.slice(src.indexOf('  const PROVIDERS'), src.indexOf('  // Plain-English captions'))
      + '; return t => providerRow(t);')(logos);
    const cap = t => src.match(new RegExp(`\\n    ${t}: \\['([^']+)', '([^']+)'\\]`)).slice(1);
    const css = src.split('\n').filter(l => /^\s*#\$\{ID\} \.lf-(vendors|logo)/.test(l)).map(l => l.trim().replace(/#\$\{ID\}/g, '#P')).join('\n');
    const card = t => `<div class="c"><div class="k">Step</div><div class="t">${cap(t)[0]}</div><div class="s">${cap(t)[1]}</div>${row(t)}</div>`;
    // The "Switch providers in minutes" slide, run from its own branch of render() with stand-ins for the canvas.
    const a = src.indexOf("} else if (s.kind === 'switch') {"), b = src.indexOf("} else if (s.kind === 'whatif')");
    const panel = {};
    const SWITCHES = new Function(src.match(/const SWITCHES = [^;]+;/)[0] + ' return SWITCHES;')();
    new Function('VENDOR_LOGOS', 'panel', 'document', 'highlight', 'idOfType', 'FUTURE', 'endCta', 'SWITCHES', 'timers', 'redraw',
      'if (true) {' + src.slice(src.indexOf('{', a) + 1, b) + '}')(logos, panel, { body: { classList: { add() {} } } }, () => {}, () => 'x', true, () => '', SWITCHES, [], () => {});
    const css2 = src.split('\n').filter(l => /^\s*(#\$\{ID\} \.lf-(swap|api)|@keyframes lf-(in|fade))/.test(l)).map(l => l.trim().replace(/#\$\{ID\}/g, '#P')).join('\n');
    const sw = `<div class="c"><div class="k">${''}</div>${panel.innerHTML}</div>`.replace('<div class="lf-kicker">', '<div class="k">').replace('<div class="lf-title">', '<div class="t">').replace('<div class="lf-sub">', '<div class="s">');
    res.writeHead(200, { ...cors, 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><meta charset="utf-8"><title>panel</title><style>body{margin:0;font-family:system-ui;background:#f1f5f9}
      #P{display:grid;gap:20px;padding:24px}.c{background:#fff;padding:40px 48px;border-radius:12px}.k{color:#2f5bea;letter-spacing:.12em;text-transform:uppercase;font-weight:600;font-size:15px}
      .t{font-size:44px;font-weight:700;margin:14px 0 18px;line-height:1.1}.s{font-size:22px;line-height:1.45;color:#334155;max-width:34ch}
      ${css}
${css2}</style><div id="P">${sw}${card('idv')}${card('kyc')}${card('aml')}</div>`);
    return;
  }
  if (req.url.startsWith('/switch')) {
    // The canvas half of "Switch providers in minutes": two stand-in steps with drawSwitch() run beside them.
    const root = path.join(dir, '..');
    const src = fs.readFileSync(path.join(root, 'presenter.js'), 'utf8');
    const logos = fs.readFileSync(path.join(root, 'logos.js'), 'utf8');
    const fn = src.slice(src.indexOf('  const SWITCHES = '), src.indexOf('  const redraw = () => {'));
    const css = src.split('\n').filter(l => /^\s*(#\$\{ID\}-overlay \.lf-(pop|reel|sw)|@keyframes lf-(flick|swgreen|out|pop))/.test(l)).map(l => l.trim().replace(/#\$\{ID\}/g, '#P')).join('\n');
    res.writeHead(200, { ...cors, 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><meta charset="utf-8"><title>switch</title><style>body{margin:0;font-family:system-ui;background:#f8fafc}
      .workflow-editor-container{position:fixed;left:0;top:0;width:520px;height:100vh;background:#f1f5f9}
      .n{position:absolute;left:120px;width:200px;height:56px;border-radius:10px;background:#fff;box-shadow:inset 0 0 0 2px #2f5bea;display:grid;place-items:center;font-weight:600}
      #P-overlay{position:fixed;inset:0;pointer-events:none;overflow:visible} ${css}
      @keyframes lf-pop{from{opacity:0}to{opacity:1}}</style>
      <div class="workflow-editor-container"><div class="n" id="idv" style="top:120px">Face Match &amp; Liveness</div><div class="n" id="kyc" style="top:240px">Identity</div></div>
      <svg id="P-overlay"></svg><script>${logos}
      const $ = s => document.querySelector(s); const overlay = $('#P-overlay');
      const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
      const visBox = id => document.getElementById(id).getBoundingClientRect();
      ${fn}
      SWITCHES.forEach(([t, a, b, d]) => drawSwitch(t, a, b, d));</script>`);
    return;
  }
  if (req.url.startsWith('/side')) {
    // A stop's side panel (?id=src-trend), from shell.js, with a grey stand-in for the portal on the left.
    const src = fs.readFileSync(path.join(dir, 'shell.js'), 'utf8');
    const css = src.slice(src.indexOf('css.textContent = `') + 19, src.indexOf('`;', src.indexOf('css.textContent = `')));
    const a = src.indexOf('  const ALL_STOPS = ['), b = src.indexOf('  ];', a) + 4;
    const stand = new Proxy({}, { has: (t, k) => k !== 'ALL_STOPS', get: () => () => '' });
    const stops = new Function('stand', 'with (stand) {' + src.slice(a, b) + ' return ALL_STOPS; }')(stand);
    const setSide = src.slice(src.indexOf('  const setSide = '), src.indexOf('  };', src.indexOf('  const setSide = ')) + 4);
    const source = src.match(/  const SOURCE = \[[^\n]+\n/)[0];
    const id = new URL(req.url, 'http://x').searchParams.get('id') || 'src-trend';
    const sd = stops.find(x => x.id === id)?.side || null;
    res.writeHead(200, { ...cors, 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><meta charset="utf-8"><title>side</title><style>${css}</style><body style="margin:0">
      <iframe id="f" style="position:fixed;inset:0;width:100vw;height:100vh;border:0;background:#e2e8f0"></iframe>
      <div id="lf-side"></div><script>const side = document.getElementById('lf-side'), mainFrame = document.getElementById('f'), ins = { style: {} }; let meterAt = 18;
      ${source}${setSide}
      setSide(${JSON.stringify(sd)});</script>`);
    return;
  }
  if (req.url.startsWith('/cards')) {
    // The shell's illustrative cards (?kind=srcTrend|srcResult|kybWays|iranTrend), built from shell.js.
    const src = fs.readFileSync(path.join(dir, 'shell.js'), 'utf8');
    const css = src.slice(src.indexOf('css.textContent = `') + 19, src.indexOf('`;', src.indexOf('css.textContent = `')));
    const code = src.slice(src.indexOf('  const FAIL_REASONS'), src.indexOf("  bar.addEventListener('click'"))
      .replace('/* @include fail-reasons.json */', () => fs.readFileSync(path.join(dir, 'fail-reasons.json'), 'utf8').trim());
    const kind = new URL(req.url, 'http://x').searchParams.get('kind') || 'srcTrend';
    res.writeHead(200, { ...cors, 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><meta charset="utf-8"><title>cards</title><style>${css}</style><body style="background:#e2e8f0">
      <div id="lf-ins"></div><script>const ins = document.getElementById('lf-ins');
      ${code}
      showInsight(${JSON.stringify(kind)});</script>`);
    return;
  }
  if (req.url.startsWith('/hop')) {
    // Fetches the build, then goes to the portal with the code in the URL fragment (fragments never leave the browser).
    const to = new URL(req.url, 'http://x').searchParams.get('to') || 'https://portal.kycaml.uat.frankiefinancial.io/app/entities';
    res.writeHead(200, { ...cors, 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><meta charset="utf-8"><title>hop</title><body>loading the demo…<script>
      fetch('/shell.js', { cache: 'no-store' }).then(r => r.text()).then(code => {
        location.href = ${JSON.stringify(to)} + '#lfcode=' + encodeURIComponent(code);
      });</script>`);
    return;
  }
  if (req.url.startsWith('/relay')) {
    // Opened from the portal tab: fetches the build and posts it back to the opener.
    res.writeHead(200, { ...cors, 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><meta charset="utf-8"><title>relay</title><body>relaying…<script>
      fetch('/shell.js', { cache: 'no-store' }).then(r => r.text()).then(code => {
        (window.opener || window.parent).postMessage({ lfShellCode: code }, '*');
        document.body.textContent = 'sent ' + code.length + ' chars';
      });</script>`);
    return;
  }
  res.writeHead(200, { ...cors, 'Content-Type': 'text/plain' });
  res.end('Leapfrog shell test server. GET /shell.js');
}).listen(port, () => console.log(`Serving the shell on http://localhost:${port}/shell.js`));
