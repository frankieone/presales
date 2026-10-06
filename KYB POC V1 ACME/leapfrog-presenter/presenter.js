/* Leapfrog presenter mode for the FrankieOne portal Workflow Builder.
 * Cosmetic only: hides portal chrome, shows the whole workflow on the left and a
 * large "spotlight" card for the current step on the right. Nothing is saved.
 * Stops: overview, each workflow step, then Risk, Audit, What if, and the Bridge.
 * Keys: → or Space = next, ← = previous, O = overview, P = toggle card, Esc = exit.
 */
(async () => {
  const ID = 'lf-presenter';
  if (window.__lfPresenter) { window.__lfPresenter.exit(); return; }
  if (window.__lfBusy) return;

  /* @include logos.js */
  // Providers shown under a step, so it's obvious the provider behind each step can be switched.
  // [logo key or null, name, words after the logo]; no logo key shows the name as text.
  const PROVIDERS = {
    idv: ['Choose your provider', [['daon', 'Daon'], ['incode', 'Incode'], ['onfido', 'Onfido'], ['sumsub', 'Sumsub'], ['idverse', 'IDVerse']]],
    kyc: ['Cascade across sources', [['dvs', 'DVS'], ['aec', 'AEC'], ['equifax', 'Equifax'], ['experian', 'Experian'], ['superchoice', 'SuperChoice']]],
    aml: ['Choose your provider', [['complyadvantage', 'ComplyAdvantage'], ['refinitiv', 'Refinitiv World-Check', 'World-Check'], ['acuris', 'Acuris']]],
  };
  const providerRow = type => {
    const p = PROVIDERS[type];
    if (!p) return '';
    const tile = ([key, name, after]) => key && VENDOR_LOGOS[key]
      ? `<span class="lf-logo"><img src="${VENDOR_LOGOS[key]}" alt="${name}">${after ? `<em>${after}</em>` : ''}</span>`
      : `<span class="lf-logo lf-txt">${name}</span>`;
    return `<div class="lf-vendors"><small>${p[0]}</small><div>${p[1].map(tile).join('')}</div></div>`;
  };

  // Plain-English captions for each workflow step type: [title, line].
  const CAPTIONS = {
    log: ['Data in', 'Your systems send the customer’s details to FrankieOne through our API, along with your own custom risk attributes, like the product, the source of funds or the channel. Individuals or businesses — we call both “entities”.'],
    blocklist: ['Blocklist & duplicates', 'Is this someone you never want to onboard? Have we already onboarded them?'],
    duplicate: ['Duplicates', 'Have we already onboarded this person?'],
    fraud: ['Fraud signals', 'Are their phone, email and device suspiciously new or risky?'],
    idv: ['Face Match, Liveness & Document Check', 'They photograph their ID and take a live selfie. We check the document for signs of tampering, match the face to it, and use liveness to stop deepfakes. Coming soon: a Face Verification Service (FVS) check against the government record.'],
    kyc: ['Identity', 'Verified against trusted data sources — cascading to a second or third source if needed.'],
    aml: ['AML screening', 'Politically exposed? Sanctioned? Adverse media?'],
    risk: ['Risk assessment', 'FrankieOne can branch a workflow based on the live risk score of the entity, during the workflow.'],
    branch: ['Branch on risk', 'The workflow can take a different path depending on the risk level, and send an entity down a different set of checks.'],
    decision: ['Outcome', 'Low → pass. Medium → your team reviews. High → fail.'],
  };

  // Example risk points for the "How the score adds up" stop: [points, reason].
  // Edit these to tell a different story. The total (and the Risk slide) updates to match.
  const POINTS = {
    blocklist: [0, 'Not on any list'],
    fraud: [0, 'Email is 3,000 days old (8 years)'],
    idv: [10, 'ID issued in New Zealand'],
    kyc: [0, 'Verified in 2 sources'],
    aml: [15, 'Family member of a local PEP'],
  };
  // Score bands: [lowest score, level, outcome, colour]. Traffic lights: green, amber, red.
  const BANDS = [[61, 'High', 'Fail', '#dc2626'], [31, 'Medium', 'Review', '#d97706'], [0, 'Low', 'Pass', '#16a34a']];
  const TRAFFIC = { green: '#16a34a', amber: '#d97706', red: '#dc2626' };
  // Context sent in with the customer's details (custom risk attributes), shown feeding "Data in".
  // The product adds risk before any check runs: the "credit card" slide compares it with an everyday account.
  const CONTEXT = {
    attrs: [['Product', 'Credit card'], ['Source of funds', 'Salary'], ['Channel', 'Mobile app']],
    points: 15, why: 'Credit card application', plain: 'Everyday account',
  };

  // ---- KYB mode: a business workflow (it has the registry and ownership lookups), e.g. DEMO-AUS-KYB-Simple ----
  // The canvas doesn't show the people the ownership lookup finds, so the presenter draws them (UBOS).
  const KYB_CAPTIONS = {
    log: ['Data in', 'Your systems send us the business: its name and ABN, with context about the application, like the product it wants.'],
    registry: ['Business registry', 'Is the business real and active? Confirmed against the Australian Business Register.'],
    ownership: ['Who owns it', 'We pull the company’s ownership from ASIC: shareholders, directors, and any companies above it.'],
    trust: ['Trust analysis', 'One of the shareholders is a trust. We read the trust deed and pull out the people behind it: trustees and beneficiaries.'],
    aml: ['Business AML', 'Is the business itself sanctioned, or in adverse media?'],
    ubos: ['The people behind it', 'From the ownership structure, we pick out the ultimate beneficial owners: the real people who own or control the business.'],
    ubokyc: ['KYC on each owner', 'Each owner runs through an individual workflow of their own: identity, fraud and AML. Diane Nicholson comes back as a PEP match.'],
    rollup: ['Owners’ risk rolls up', 'Each owner’s risk adds to the business’s risk. Diane’s PEP match makes her medium risk, so Booth Corporation is medium risk too.'],
    risk: ['Risk assessment', 'Everything we learned about the business and its owners adds up to one risk score: medium, because of Diane.'],
    branch: CAPTIONS.branch,
    decision: CAPTIONS.decision,
  };
  // The people the workflow finds. The first is handed on to the individual intro. trust: found by the trust analysis.
  const UBOS = [
    { first: 'Diane', last: 'Nicholson', role: 'Beneficial owner', flag: 'PEP match', level: 'Medium' }, // rolls the business up to medium
    { first: 'Jane', last: 'Chopper', role: 'Beneficial owner' },
    { first: 'Sarah', last: 'Spencer', role: 'Beneficial owner' },
    { first: 'Michael', last: 'Booth', role: 'Booth Family Trust beneficiary', via: 'Beneficiary · via the trust', trust: true },
  ];
  // KYB auto-setup: the trust analysis step (its Document ID is a placeholder; nothing is saved).
  const KYB_LEVEL = UBOS.some(p => p.level === 'Medium') ? 'Medium' : 'Low'; // the business, after the roll-up
  const KYB_SETUP = { trust: { type: 'Trust Analysis', name: 'Trust deed analysis', docId: 'trust-deed' } };
  const KYB_CONTEXT = { title: 'BUSINESS', attrs: [['Name', 'Booth Corporation'], ['ABN', '89 060 748 156'], ['Product', 'Business account']] };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  if (!$('.react-flow')) { alert('Open a workflow in Workflow Builder first.'); return; }

  // Close any open step panel so the canvas has the space.
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const KYB = $$('.react-flow__node').some(n => /^step_organizationdatafetch/.test(n.dataset.id || ''));
  // The on-rails shell's track (from configure.html), if any. future: false leaves out the three questions.
  let TRACK = null;
  try { TRACK = window.top.__lfShellTrack || null; } catch (e) { /* not framed */ }
  let inShell = false;
  try { inShell = !!window.top.__lfShell; } catch (e) { /* not framed */ }
  // The three questions: straight after the walkthrough when the presenter runs on its own, or for an older track
  // that asks for them (future: true).
  const FUTURE = !inShell || !!(TRACK && TRACK.future === true);
  // In the shell, the questions are their own stop ("Where FrankieOne is heading", kyc-future), which opens them later.
  const SPLIT = !FUTURE && (!TRACK || !Array.isArray(TRACK.stops) || TRACK.stops.includes('kyc-future'));
  // Which intro runs first in this track (the configure page can put either first; by default the KYC one).
  const ORDER = TRACK && Array.isArray(TRACK.stops) ? TRACK.stops : ['kyc-intro', 'kyb-intro'];
  const before = (a, b) => inShell && ORDER.includes(a) && ORDER.includes(b) && ORDER.indexOf(a) < ORDER.indexOf(b);
  const FROM_KYB = !KYB && before('kyb-intro', 'kyc-intro'); // the KYC intro, after the KYB one
  const AFTER_KYC = KYB && before('kyc-intro', 'kyb-intro'); // the KYB intro, after the KYC one
  const KYB_NEXT = !KYB && before('kyc-intro', 'kyb-intro'); // the KYC intro, with the KYB one still to come
  const CAP = KYB ? KYB_CAPTIONS : CAPTIONS;

  // ---- Auto-setup: make the canvas match the demo layout (nothing is saved) ----
  // Data in → Blocklist / Duplicate → Phone, Email, Device Fraud → Face Match, Liveness & Document → KYC → AML → Risk → branch
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const SETUP = {
    blocklist: { type: 'Blocklist', name: 'Run Blocklist / Duplicate Check' },
    fraud: { type: 'Fraud', name: 'Phone, Email, Device Fraud Check', provider: 'Testbed Fraud', ruleset: 'Email + Phone' },
    idv: { type: 'IDV', name: 'Face Match, Liveness & Document Check', ruleset: 'Full Bio' },
  };
  const taskIds = () => $$('.react-flow__node-taskNode').map(n => n.dataset.id);
  const findId = re => taskIds().find(id => re.test(id));
  const dlg = () => $$('[role=dialog]').pop();
  const opts = () => $$('[role=option]');
  const firstLine = o => o.innerText.trim().split('\n')[0].trim();
  const pickAuto = async (input, text) => {
    input.focus(); input.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); await wait(300);
    const find = () => opts().find(o => firstLine(o) === text) || opts().find(o => firstLine(o).startsWith(text));
    let o = find();
    if (!o) { input.parentElement.querySelector('button[aria-label=Open]')?.click(); await wait(300); o = find(); }
    if (!o) throw new Error(`Couldn't find "${text}" in the list`);
    o.click(); await wait(300);
  };
  const pickSelect = async (el, text) => {
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 })); await wait(300);
    const o = opts().find(o => o.innerText.includes(text));
    if (!o) throw new Error(`Couldn't find provider "${text}"`);
    o.click(); await wait(300);
  };
  const setText = (input, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const addAfter = async (afterId, spec) => {
    const plus = $$('.react-flow__node-addNode').find(n => n.dataset.id.startsWith(`add-${afterId}-`))?.querySelector('.add-node');
    if (!plus) throw new Error(`Couldn't find where to add "${spec.name}"`);
    plus.click(); await wait(500);
    if (!dlg()) throw new Error('The add-step dialog did not open');
    await pickAuto(dlg().querySelector('input[role=combobox]'), spec.type);
    if (spec.provider) await pickSelect(dlg().querySelector('div[role=combobox]'), spec.provider);
    if (spec.ruleset) { const ac = $$('input[role=combobox]', dlg()); await pickAuto(ac[ac.length - 1], spec.ruleset); }
    setText(dlg().querySelector('input[name=name]'), spec.name); await wait(200);
    if (spec.docId) { const ins = $$('input:not([role=combobox])', dlg()).filter(x => x.name !== 'name'); setText(ins[ins.length - 1], spec.docId); await wait(200); }
    $$('button', dlg()).find(b => /Add Task/.test(b.innerText)).click(); await wait(900);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200);
  };
  const removeStep = async id => {
    const n = $(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
    const t = n?.querySelector('.task-node-wrapper') || n;
    if (!t) return;
    t.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); t.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); t.click(); await wait(600);
    $$('button').find(b => /Delete step/.test(b.innerText))?.click(); await wait(500);
    $$('[role=dialog] button').find(b => b.innerText.trim() === 'Delete')?.click(); await wait(800);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200);
  };
  const autoSetupKyb = async () => {
    const own = findId(/^step_organizationdatafetch_ownership/);
    if (!own || findId(/^step_trust/)) return false;
    await addAfter(own, KYB_SETUP.trust);
    return true;
  };
  const autoSetup = async () => {
    const logId = findId(/^log_/);
    if (!logId) return false;
    let changed = false;
    let blId = findId(/^step_blocklist/);
    if (!blId) { await addAfter(logId, SETUP.blocklist); blId = findId(/^step_blocklist/); changed = true; }
    const fraudRe = /^step_fraud_phone,_email,_device/;
    let frId = findId(fraudRe);
    if (!frId) { await addAfter(blId, SETUP.fraud); frId = findId(fraudRe); changed = true; }
    for (const old of taskIds().filter(id => /^step_fraud/.test(id) && id !== frId)) { await removeStep(old); changed = true; }
    if (!findId(/^step_idv/)) { await addAfter(frId, SETUP.idv); changed = true; }
    return changed;
  };
  const cover = document.createElement('div');
  cover.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#fff;display:flex;align-items:center;justify-content:center;font:600 20px system-ui,sans-serif;color:#2f5bea';
  cover.textContent = 'Setting up the workflow…';
  document.body.appendChild(cover);
  window.__lfBusy = true;
  try {
    await (KYB ? autoSetupKyb() : autoSetup());
    // If a step didn't make it (a dialog that didn't open in time, or a stray key press), close any open dialog and
    // have one more go. Set-up skips the steps that are already there.
    const missing = () => KYB ? !findId(/^step_trust/) : !(findId(/^step_blocklist/) && findId(/^step_fraud_phone,_email,_device/) && findId(/^step_idv/));
    if (missing()) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(500);
      $$('[role=dialog] button').find(b => /^Cancel$/.test(b.innerText.trim()))?.click(); await wait(300);
      await (KYB ? autoSetupKyb() : autoSetup());
    }
    if (missing()) throw new Error('a step is still missing after a second try');
  }
  catch (err) {
    const msg = 'Presenter set-up stopped: ' + err.message + '\nYou can add the missing steps by hand and click the bookmark again.';
    // Set up out of sight by the shell: leave the message for the shell to show when this intro comes on screen.
    let hidden = false;
    try { const sh = window.top.__lfShell; hidden = !!(sh && sh.active && sh.active() !== window); } catch (e) { /* not framed */ }
    if (hidden) window.__lfSetupError = msg; else alert(msg);
  }
  finally { cover.remove(); window.__lfBusy = false; }

  const banner = $$('.frankie-workflows .shrink-0').find(e => /Experimental feature/.test(e.innerText));
  if (banner) banner.classList.add('lf-hide');

  const BLUE = '#2f5bea';
  const css = document.createElement('style');
  css.id = ID + '-css';
  css.textContent = `
    .lf-hide{display:none!important}
    body.lf-on .workflow-editor-container{position:fixed!important;inset:0 auto 0 0!important;width:var(--lf-canvas,58vw)!important;height:100vh!important;z-index:9998!important;background:#f6f7fb!important;transition:width .35s ease}
    body.lf-on .workflow-editor-container>[class*="editor-left-panel"]{width:100%!important;height:100%!important;flex:1 1 auto!important}
    body.lf-on .workflow-editor-container>[class*="component-panel"],body.lf-on .workflow-editor-container>.node-config-container{display:none!important}
    body.lf-on .editor-left-panel-narrow,body.lf-on .reactflow-wrapper,body.lf-on .react-flow{width:100%!important;height:100%!important;flex:1 1 auto!important}
    body.lf-on .node-config-container,
    body.lf-on .react-flow__minimap,
    body.lf-on .react-flow__attribution,
    body.lf-on .react-flow__controls,
    body.lf-on .react-flow__panel.top.left{display:none!important}
    body.lf-on .react-flow__node-addNode{opacity:0!important;pointer-events:none!important}
    body.lf-on .react-flow__node[class*="wf-change"]{outline:none!important}
    body.lf-on .react-flow__node.wf-change-removed{display:none!important}
    body.lf-on .react-flow__edge-path{stroke:#b8bfcc!important}
    body.lf-on .react-flow__node,body.lf-on .react-flow__edge{transition:opacity .3s ease}
    body.lf-on.lf-focus .react-flow__node:not(.lf-cur):not(.lf-sweep){opacity:.22}
    body.lf-on.lf-focus .react-flow__edge{opacity:.3}
    body.lf-on .react-flow__node.lf-cur>*{box-shadow:0 0 0 3px ${BLUE},0 12px 32px rgba(47,91,234,.4)!important;border-radius:10px;transition:transform .3s ease}
    body.lf-on .react-flow__node-taskNode .task-node-wrapper{transform:scale(1.22);transform-origin:center;transition:transform .3s ease}
    body.lf-on .react-flow__node-taskNode[data-id^="step_decision"] .task-node-wrapper{transform:scale(1.1)}
    body.lf-on .react-flow__node-taskNode.lf-cur .task-node-wrapper{transform:scale(1.34)}
    body.lf-on .react-flow__node-taskNode.lf-cur[data-id^="step_decision"] .task-node-wrapper{transform:scale(1.16)}
    body.lf-on .react-flow__node-taskNode[data-id^="step_decision"][data-id*="_pass"] .task-node-wrapper{transform:translateX(-40px) scale(1.1)}
    body.lf-on .react-flow__node-taskNode[data-id^="step_decision"][data-id*="_fail"] .task-node-wrapper{transform:translateX(40px) scale(1.1)}
    body.lf-on .react-flow__node-taskNode.lf-cur[data-id^="step_decision"][data-id*="_pass"] .task-node-wrapper{transform:translateX(-40px) scale(1.16)}
    body.lf-on .react-flow__node-taskNode.lf-cur[data-id^="step_decision"][data-id*="_fail"] .task-node-wrapper{transform:translateX(40px) scale(1.16)}
    body.lf-on .task-node-title{font-size:22px!important;line-height:1.15!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;font-weight:600!important;height:auto!important}
    body.lf-on .task-node-subtitle{display:none!important}
    body.lf-on .react-flow__node.lf-sub-on .task-node-subtitle{display:block!important;font-size:15px!important;color:#475569!important;font-weight:500!important;white-space:normal!important}
    body.lf-on .testbed-badge{display:none!important}
    body.lf-on .task-node-label-group{height:auto!important}
    body.lf-on .react-flow__node-taskNode:not([data-id^="step_decision"]) .task-node-icon{display:none!important}
    body.lf-on .react-flow__node-taskNode:not([data-id^="step_decision"]) .task-node-container{justify-content:center!important;gap:0!important;column-gap:0!important}
    body.lf-on .react-flow__node-taskNode:not([data-id^="step_decision"]) .task-node-label-group{width:auto!important;max-width:none!important;flex:1 1 auto!important;min-width:0!important;text-align:center!important;margin:0!important;padding:0!important}
    body.lf-on .react-flow__node-taskNode[data-id^="step_decision"] .task-node-icon{transform:scale(1.15)}
    body.lf-on .react-flow__edgelabel-renderer *{font-size:16px!important;line-height:1.3!important}
    body.lf-on .react-flow__node.lf-sweep>*{box-shadow:0 0 0 2px ${BLUE},0 6px 18px rgba(47,91,234,.3)!important;border-radius:10px;transition:box-shadow .2s ease}
    #${ID}-overlay{position:fixed;inset:0;pointer-events:none;z-index:9998;overflow:visible}
    #${ID}-overlay .lf-draw{stroke-dasharray:6 6;animation:lf-dash 1s linear infinite}
    @keyframes lf-dash{to{stroke-dashoffset:-12}}
    #${ID}-overlay .lf-pop{opacity:0;animation:lf-pop .35s ease forwards}
    #${ID}-overlay .lf-reel{animation:lf-flick .55s cubic-bezier(.3,1.45,.55,1) forwards}
    @keyframes lf-flick{to{transform:translateY(var(--h))}}
    #${ID}-overlay .lf-swbox{stroke:#cbd5e1;animation:lf-swgreen .3s ease forwards}
    #${ID}-overlay .lf-swline{stroke:#cbd5e1;animation:lf-swgreen .3s ease forwards}
    @keyframes lf-swgreen{to{stroke:#22c55e}}
    #${ID}-overlay .lf-swtag{fill:#94a3b8;animation:lf-out .2s ease forwards}
    #${ID}-overlay .lf-swdone{fill:#16a34a;opacity:0;animation:lf-pop .3s ease forwards}
    @keyframes lf-out{to{opacity:0}}
    @keyframes lf-pop{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}
    #${ID} .lf-tally{display:grid;grid-template-columns:1fr auto;gap:8px 24px;margin:6px 0 24px;font-size:clamp(16px,1.45vw,22px);max-width:30em}
    #${ID} .lf-tally span{color:#334155}
    #${ID} .lf-tally b{text-align:right;font-variant-numeric:tabular-nums}
    #${ID} .lf-tally .lf-total{border-top:2px solid #e2e8f0;padding-top:10px;font-weight:700;color:#0f172a}
    #${ID}{position:fixed;top:0;right:0;bottom:0;left:var(--lf-canvas,58vw);z-index:9999;background:#fff;display:flex;flex-direction:column;justify-content:center;padding:6vh 4vw;box-sizing:border-box;font-family:inherit;color:#0f172a;border-left:1px solid #e5e7eb;transition:left .35s ease, opacity .25s ease}
    #${ID}.lf-gone{opacity:0;pointer-events:none}
    #${ID} .lf-kicker{font-size:15px;letter-spacing:.12em;text-transform:uppercase;color:${BLUE};font-weight:600;margin-bottom:18px}
    #${ID} .lf-title{font-size:clamp(30px,3.6vw,54px);line-height:1.1;font-weight:700;margin:0 0 22px}
    #${ID} .lf-sub{font-size:clamp(18px,1.7vw,26px);line-height:1.45;color:#334155;max-width:34ch}
    #${ID} .lf-node{font-size:15px;color:#64748b;margin-top:28px;display:flex;gap:10px;align-items:center}
    #${ID} .lf-node b{color:#0f172a;font-weight:600}
    #${ID} .lf-vendors{margin-top:26px}
    #${ID} .lf-swaps{margin:18px 0 24px;padding-left:1.1em;font-size:clamp(17px,1.5vw,22px);color:#334155;line-height:1.6}
    #${ID} .lf-swaps b{color:#0f172a}
    #${ID} .lf-api{display:grid;grid-template-columns:1fr;gap:4px;align-items:center;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:12px;padding:14px 18px;max-width:34em}
    #${ID} .lf-api code{grid-row:span 2;font-size:13px;background:#fff;border:1px solid #d1fae5;border-radius:8px;padding:6px 9px;color:#334155}
    #${ID} .lf-api b{color:#15803d;font-size:clamp(16px,1.4vw,20px)}
    #${ID} .lf-api span{color:#475569;font-size:14px}
    #${ID} .lf-vendors small{display:block;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#64748b;font-weight:600;margin-bottom:10px}
    #${ID} .lf-vendors>div{display:flex;flex-wrap:wrap;gap:10px}
    #${ID} .lf-logo{display:inline-flex;align-items:center;gap:6px;height:46px;padding:0 14px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.05)}
    #${ID} .lf-logo img{height:24px;width:auto;display:block}
    #${ID} .lf-logo em{font-style:normal;font-weight:700;font-size:17px;color:#1d4f91;letter-spacing:-.01em}
    #${ID} .lf-logo.lf-txt{font-weight:800;font-size:18px;color:#0f172a;letter-spacing:-.01em}
    #${ID} .lf-tiles{display:flex;gap:14px;margin:6px 0 26px;flex-wrap:wrap}
    #${ID} .lf-dot{display:inline-block;width:.72em;height:.72em;border-radius:50%;margin-right:.45em;vertical-align:.02em;box-shadow:0 0 0 3px rgba(15,23,42,.06)}
    #${ID} .lf-compare{display:grid;grid-template-columns:auto 1fr 1fr;gap:0;margin:6px 0 26px;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;font-size:clamp(16px,1.5vw,22px)}
    #${ID} .lf-compare>*{padding:12px 16px;border-top:1px solid #eef2f7}
    #${ID} .lf-compare>.h{border-top:0;font-size:.72em;letter-spacing:.08em;text-transform:uppercase;color:#64748b;font-weight:700;background:#f8fafc}
    #${ID} .lf-compare>.l{color:#64748b;font-size:.8em;display:flex;align-items:center}
    #${ID} .lf-compare b{font-weight:700}
    #${ID} .lf-lights{display:flex;flex-direction:column;gap:12px;margin:4px 0 22px;font-size:clamp(18px,1.7vw,26px)}
    #${ID} .lf-lights div{display:flex;align-items:center}
    #${ID} .lf-lights small{color:#64748b;margin-left:.4em;font-size:.8em}
    body.lf-on .react-flow__node-taskNode[data-id^="step_decision"][data-id*="_pass"] .task-node-container{background:#f0fdf4!important;box-shadow:inset 0 0 0 2px #16a34a!important}
    body.lf-on .react-flow__node-taskNode[data-id^="step_decision"][data-id*="_review"] .task-node-container{background:#fffbeb!important;box-shadow:inset 0 0 0 2px #d97706!important}
    body.lf-on .react-flow__node-taskNode[data-id^="step_decision"][data-id*="_fail"] .task-node-container{background:#fef2f2!important;box-shadow:inset 0 0 0 2px #dc2626!important}
    #${ID} .lf-tile{flex:1;min-width:120px;border:1px solid #e2e8f0;border-radius:12px;padding:16px 18px}
    #${ID} .lf-tile small{display:block;font-size:13px;color:#64748b;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px}
    #${ID} .lf-tile b{font-size:clamp(22px,2.4vw,34px);font-weight:700}
    #${ID} .lf-tile .lf-low{color:#15803d}
    #${ID} .lf-rows{display:flex;flex-direction:column;gap:14px;margin:4px 0 26px}
    #${ID} .lf-row{display:flex;gap:14px;align-items:baseline;font-size:clamp(18px,1.7vw,26px);line-height:1.35;color:#0f172a}
    #${ID} .lf-row i{font-style:normal;font-weight:700;width:1.4em;flex:none;text-align:center}
    #${ID} .lf-row i.ok{color:#15803d}
    #${ID} .lf-row i.q{color:#d97706}
    #${ID} .lf-row i.n{color:${BLUE}}
    #${ID} .lf-row small{display:block;font-size:.72em;color:#64748b;font-weight:400;margin-top:4px}
    #${ID} .lf-cta{font-size:clamp(18px,1.6vw,24px);font-weight:600;color:${BLUE};margin-top:10px}
    #${ID} .lf-steps{position:absolute;bottom:4vh;left:6vw;right:6vw;display:flex;gap:6px}
    #${ID} .lf-steps i{flex:1;height:4px;border-radius:2px;background:#e2e8f0}
    #${ID} .lf-steps i.on{background:${BLUE}}
    #${ID} .lf-help{position:absolute;top:2.5vh;right:2.5vw;font-size:12px;color:#94a3b8}
    #${ID} .lf-row.lf-dim{opacity:.38}
    #${ID} .lf-row.lf-new{animation:lf-in .45s ease both}
    @keyframes lf-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
    #lf-meter{position:fixed;top:2.5vh;left:calc(var(--lf-canvas,58vw) * .07);width:calc(var(--lf-canvas,58vw) * .86);z-index:9999;box-sizing:border-box;background:#fff;border:1px solid #e2e8f0;border-radius:16px;box-shadow:0 10px 30px rgba(15,23,42,.12);padding:16px 22px 16px;color:#0f172a;opacity:0;transform:translateY(-10px);transition:opacity .4s ease,transform .4s ease}
    #lf-meter.on{opacity:1;transform:none}
    #lf-meter .lf-m+.lf-m{margin-top:16px;padding-top:14px;border-top:1px solid #eef2f7}
    #lf-meter .lf-m2{display:none}
    #lf-meter .lf-alertrow{display:none;gap:10px;align-items:flex-start;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;border-radius:10px;padding:10px 12px;margin-bottom:14px;font-size:clamp(12px,1vw,15px);line-height:1.35}
    #lf-meter .lf-alertrow b{white-space:nowrap;color:#dc2626}
    #lf-meter.q2 .lf-alertrow{display:flex;animation:lf-in .45s ease both}
    body.lf-on .react-flow__node.lf-alert>*{border-radius:10px;animation:lf-alarm 1.4s ease-in-out infinite}
    @keyframes lf-alarm{0%,100%{box-shadow:0 0 0 3px #dc2626,0 0 0 6px rgba(220,38,38,.25)}50%{box-shadow:0 0 0 3px #dc2626,0 0 0 16px rgba(220,38,38,0)}}
    body.lf-on .react-flow__node.lf-fixed>*{border-radius:10px;box-shadow:0 0 0 3px #16a34a,0 10px 26px rgba(22,163,74,.3)}
    #lf-meter.sim .lf-m2{display:block;animation:lf-in .45s ease both}
    #lf-meter .lf-proposal{display:none;align-items:center;justify-content:space-between;gap:14px;margin-top:14px;padding:12px 14px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;font-size:clamp(12px,1vw,15px);line-height:1.35;color:#1e3a8a}
    #lf-meter .lf-proposal b{color:#2f5bea}
    #lf-meter.q3 .lf-proposal{display:flex;animation:lf-in .45s ease both}
    #lf-meter .lf-proposal .lf-sim{flex:none}
    #lf-meter .lf-sim.pressed{animation:lf-press .35s ease}
    @keyframes lf-press{0%{transform:scale(1)}40%{transform:scale(.9)}100%{transform:scale(1)}}
    #lf-meter .lf-sim.running{background:#64748b;animation:none;cursor:default}
    #lf-meter .lf-sim.done{background:#16a34a;animation:none;cursor:default}
    #lf-meter .lf-bar.running::after{content:'';position:absolute;inset:0;border-radius:7px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.75),transparent) no-repeat;background-size:35% 100%;animation:lf-shimmer 1s linear infinite}
    @keyframes lf-shimmer{from{background-position:-40% 0}to{background-position:140% 0}}
    #lf-meter .lf-mh{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:10px}
    #lf-meter .lf-mh b{font-size:clamp(13px,1.05vw,17px);letter-spacing:.06em;text-transform:uppercase;color:#64748b}
    #lf-meter .lf-mh span{font-size:clamp(13px,1.1vw,18px);font-weight:700;transition:color .6s ease}
    #lf-meter .lf-bar{position:relative;height:14px;border-radius:7px;background:linear-gradient(90deg,#94a3b8 0%,#cbd5e1 22%,#22c55e 38%,#22c55e 62%,#fb923c 78%,#ef4444 100%)}
    #lf-meter .lf-bar i{position:absolute;top:-8px;left:50%;width:6px;height:30px;border-radius:3px;background:#0f172a;transform:translateX(-50%);box-shadow:0 0 0 3px #fff,0 3px 10px rgba(15,23,42,.35);transition:left 1.3s cubic-bezier(.2,.85,.25,1)}
    #lf-meter .lf-ends{display:flex;justify-content:space-between;margin-top:8px;font-size:clamp(11px,.85vw,14px);font-weight:600;color:#64748b}
    #lf-meter .lf-sim{display:inline-flex;align-items:center;gap:8px;background:#2f5bea;color:#fff;font-family:inherit;font-weight:700;font-size:clamp(14px,1.1vw,17px);border:0;border-radius:10px;padding:10px 18px;cursor:pointer;animation:lf-pulse 1.8s ease-in-out infinite}
    @keyframes lf-pulse{0%,100%{box-shadow:0 6px 16px rgba(47,91,234,.3)}50%{box-shadow:0 6px 28px rgba(47,91,234,.65)}}
  `;
  document.head.appendChild(css);
  document.body.classList.add('lf-on');

  const panel = document.createElement('div');
  panel.id = ID;
  document.body.appendChild(panel);
  const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  overlay.id = ID + '-overlay';
  document.body.appendChild(overlay);

  // ---- Workflow steps, in order (breadth-first walk of the edges from the start node) ----
  const typeOf = n => {
    const id = n.dataset.id || '';
    if (n.classList.contains('react-flow__node-branchNode')) return 'branch';
    if (id.startsWith('log_')) return 'log';
    if (id.startsWith('step_organizationdatafetch')) return /ownership/i.test(id) ? 'ownership' : 'registry';
    if (id.startsWith('step_selectentitycategories')) return 'ubos';
    if (id.startsWith('run_workflow')) return 'ubokyc';
    if (id.startsWith('step_associatedentitiesrisk')) return 'rollup';
    const m = id.match(/^(?:step_)?([a-z]+)/);
    return m ? m[1] : 'step';
  };
  // The steps come from the canvas's connecting lines. Right after set-up adds a step, the builder redraws them, and
  // reading too early finds only part of the workflow (and an intro with almost no slides). So wait, up to a few
  // seconds, until the lines run all the way from start to finish and stop changing.
  const readLinks = () => {
    const m = {};
    $$('.react-flow__edge').forEach(e => {
      const [src, dst] = (e.dataset.id || '').split('->');
      if (src && dst) (m[src] = m[src] || []).push(dst);
    });
    return m;
  };
  const reaches = (m, to) => {
    const s = new Set(['$_start']), q = ['$_start'];
    while (q.length) (m[q.shift()] || []).forEach(d => { if (!s.has(d)) { s.add(d); q.push(d); } });
    return s.has(to);
  };
  for (let t = 0, last = -1; t < 40; t++) {
    const m = readLinks(), count = Object.values(m).flat().length;
    if (reaches(m, '$_finish') && count === last) break;
    last = count;
    await wait(250);
  }
  const next = readLinks();
  const order = [], seen = new Set(['$_start']), queue = ['$_start'];
  while (queue.length) {
    const cur = queue.shift();
    (next[cur] || []).forEach(d => { if (!seen.has(d)) { seen.add(d); order.push(d); queue.push(d); } });
  }
  const isStep = id => { const n = $(`.react-flow__node[data-id="${CSS.escape(id)}"]`); return n && (n.classList.contains('react-flow__node-taskNode') || n.classList.contains('react-flow__node-branchNode')); };
  const stepIds = order.filter(isStep);
  const nodeEl = id => $(`.react-flow__node[data-id="${CSS.escape(id)}"]`);
  const idOfType = t => stepIds.find(id => typeOf(nodeEl(id)) === t);

  const stops = [];
  stepIds.forEach(id => {
    const n = nodeEl(id), t = typeOf(n);
    const last = stops[stops.length - 1];
    if (t === 'decision' && last && last.type === 'decision') { last.ids.push(id); return; }
    stops.push({ kind: 'step', type: t, ids: [id], name: (n.innerText.split('\n').find(s => s && s !== 'TESTBED') || '').trim() });
  });
  // Individual intro: no separate Outcome stop. Branch on risk lights up Risk assessment and every outcome
  // (Low / Medium / High) at once, and says what each one does, so the walkthrough ends there.
  if (!KYB) {
    const di = stops.findIndex(x => x.type === 'decision'), br = stops.find(x => x.type === 'branch');
    if (di >= 0 && br) {
      const riskNode = stepIds.find(id => typeOf(nodeEl(id)) === 'risk');
      br.ids.push(...stops[di].ids, ...(riskNode ? [riskNode] : []));
      br.outcomes = true;
      stops.splice(di, 1);
    }
  }
  const stepCount = stops.length;

  // "Data in" sits outside the workflow, so after it comes a stop for the workflow as a whole.
  const logId = stepIds.find(id => typeOf(nodeEl(id)) === 'log');
  const flowIds = stepIds.filter(id => id !== logId);
  if (logId && stops[0]?.type === 'log') stops.splice(1, 0, { kind: 'workflow' });

  // Straight after the Risk assessment step: how the checks' points add up to the score.
  const scored = flowIds.map(id => ({ id, t: typeOf(nodeEl(id)) })).filter(x => POINTS[x.t]);
  const total = scored.reduce((sum, x) => sum + POINTS[x.t][0], 0);
  const band = BANDS.find(b => total >= b[0]);
  const totalCC = total + CONTEXT.points;
  const bandCC = BANDS.find(b => totalCC >= b[0]);
  if (KYB) {
    // The KYC step sits inside the "For each UBO" loop: light the loop up with it.
    const kycStop = stops.find(s => s.type === 'ubokyc');
    const loopId = $$('.react-flow__node-loopNode')[0]?.dataset.id;
    if (kycStop && loopId) kycStop.ids.push(loopId);
    // KYB ends by handing one of the owners (Diane) on to the individual intro. After the KYC intro there's no
    // hand-off: the individual workflow has already been shown, so the KYB intro ends on its last step.
    if (!AFTER_KYC) stops.push({ kind: 'handoff' });
  } else {
    const riskStop = stops.findIndex(s => s.kind === 'step' && s.type === 'risk');
    // After the score: the same customer applying for a credit card, whose product adds risk from the start.
    if (riskStop >= 0 && scored.length) stops.splice(riskStop + 1, 0, { kind: 'score' }, { kind: 'context' });
    // From the KYB story: Diane is one of Booth Corporation's owners, so her move to medium moves the business too.
    const ctxStop = stops.findIndex(x => x.kind === 'context');
    if (FROM_KYB && ctxStop >= 0) stops.splice(ctxStop + 1, 0, { kind: 'business' });

    // ---- The talk-track stops after the walkthrough ----
    // The result slide ("you get three things") sits just before the Outcome step.
    const outcomeStop = stops.findIndex(s => s.kind === 'step' && s.type === 'decision');
    stops.splice(outcomeStop >= 0 ? outcomeStop : stops.length, 0, { kind: 'risk' });
    // "What if only risky customers did the ID + selfie?" sits straight after Branch on risk.
    const branchStop = stops.findIndex(s => s.kind === 'step' && s.type === 'branch');
    stops.splice(branchStop >= 0 ? branchStop + 1 : stops.length, 0, { kind: 'whatif' });
    stops.push({ kind: 'audit' });
    // Straight after: respond to a new threat by switching the provider behind a step, with no change to the API.
    if (idOfType('idv') || idOfType('kyc')) stops.push({ kind: 'switch' });
    // "Where FrankieOne is heading" (the three questions) talks about future features. A track from the configure
    // page can leave it out, and the intro then ends on the audit slide.
    if (FUTURE || SPLIT) stops.push({ kind: 'bridge', q: 1, noMeter: true }, { kind: 'bridge', q: 1 }, { kind: 'bridge', q: 2 }, { kind: 'bridge', q: 3 }, { kind: 'bridge', q: 3, sim: true });
  }
  const uboStop = stops.findIndex(s => s.type === 'ubos');
  const trustStop = stops.findIndex(s => s.type === 'trust');

  // ---- Drawing helpers ----
  let timers = [];
  const clearFx = () => {
    timers.forEach(clearTimeout); timers = [];
    $$('.react-flow__node.lf-cur, .react-flow__node.lf-sweep').forEach(n => n.classList.remove('lf-cur', 'lf-sweep'));
    overlay.innerHTML = '';
  };
  const highlight = ids => ids.forEach(id => nodeEl(id)?.classList.add('lf-cur'));
  // The last slide's pointer to what comes next, when the three questions are left out.
  const endCta = () => `<div class="lf-cta">${KYB_NEXT ? 'Next: it works the same for businesses' : 'Next: a customer who’s been through it'} →</div>`;

  // What-if branch: a small "If low risk" node off the side of the fraud step, with a path
  // from it straight into the identity step, skipping the ID + selfie step.
  const drawBypass = () => {
    const a = nodeEl(idOfType('fraud')), b = nodeEl(idOfType('kyc'));
    if (!a || !b) return;
    const box = n => (n.querySelector('.task-node-container') || n).getBoundingClientRect();
    const ra = box(a), rb = box(b);
    const canvasRight = $('.workflow-editor-container').getBoundingClientRect().right;
    const GREEN = '#15803d', NS = 'http://www.w3.org/2000/svg';
    const gap = Math.max(18, ra.width * 0.14);
    const bh = ra.height * 0.72;
    let bw = Math.max(96, ra.width * 0.6);
    const bx = ra.right + gap;
    if (bx + bw > canvasRight - 10) bw = Math.max(72, canvasRight - 10 - bx);
    const ya = ra.top + ra.height / 2, by = ya - bh / 2, cx = bx + bw / 2;
    const yb = rb.top + rb.height / 2, xEnd = rb.right;
    const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
    const line = d => el('path', { d, fill: 'none', stroke: GREEN, 'stroke-width': 3, class: 'lf-draw' });
    const out = line(`M ${ra.right} ${ya} H ${bx}`);
    const back = line(`M ${cx} ${by + bh} V ${yb} H ${xEnd + 12}`);
    const head = el('polygon', { points: `${xEnd + 1},${yb} ${xEnd + 13},${yb - 7} ${xEnd + 13},${yb + 7}`, fill: GREEN });
    const rect = el('rect', { x: bx, y: by, width: bw, height: bh, rx: 10, fill: '#fff', stroke: GREEN, 'stroke-width': 2.5 });
    const fs = Math.max(11, Math.min(bh * 0.36, bw / 6.2));
    const text = el('text', { x: cx, y: ya + fs * 0.35, 'text-anchor': 'middle', style: `font: 700 ${fs}px system-ui, sans-serif; fill: ${GREEN}` });
    text.textContent = 'If low risk';
    overlay.append(out, back, head, rect, text);
  };

  const measureCanvas = document.createElement('canvas').getContext('2d');
  const textWidth = (t, size, weight, font) => { measureCanvas.font = `${weight} ${size}px ${font}`; return measureCanvas.measureText(t).width; };
  const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const visBox = id => { const n = nodeEl(id); return n && (n.querySelector('.task-node-container') || n).getBoundingClientRect(); };

  // Arrow from "Data in via API" (moved to the left) into the first check of the workflow.
  const drawDataIn = () => {
    if (!logId || !flowIds[0]) return;
    const a = visBox(logId), b = visBox(flowIds[0]);
    if (!a || !b) return;
    const s = stops[i];
    const active = !s || (s.kind === 'step' && s.type === 'log') || s.kind === 'workflow';
    const colour = active ? BLUE : '#94a3b8';
    const y = b.top + b.height / 2, x1 = a.right + 6, x2 = b.left - 4;
    const g = svgEl('g', { opacity: active || !document.body.classList.contains('lf-focus') ? 1 : 0.3 });
    g.append(
      svgEl('path', { d: `M ${x1} ${y} H ${x2 - 12}`, stroke: colour, 'stroke-width': 3, fill: 'none' }),
      svgEl('polygon', { points: `${x2},${y} ${x2 - 13},${y - 7} ${x2 - 13},${y + 7}`, fill: colour }),
    );
    const label = svgEl('text', { x: x1 + (x2 - x1) * 0.38, y: y - 10, 'text-anchor': 'middle', style: `font: 700 ${Math.max(11, a.height * 0.22)}px system-ui, sans-serif; fill: ${colour}` });
    label.textContent = 'API';
    g.append(label);
    overlay.append(g);
  };

  // Connectors between the steps. The builder's own lines run step → "+" button → step across a small gap, and the
  // steps here are drawn larger (1.22×, 1.34× when highlighted), so they cover those lines and leave only stray
  // arrowheads. Draw each step-to-step link ourselves, from edge to edge of what's on screen, and hide the builder's.
  // Data in, the branch's outcomes and anything else drawn elsewhere keep their own arrows.
  const stepSet = new Set(stepIds);
  const LINKS = [];
  stepIds.forEach(src => {
    if (src === logId || typeOf(nodeEl(src)) === 'branch') return;
    const walk = (cur, via) => (next[cur] || []).forEach(d => {
      const path = [...via, `${cur}->${d}`];
      if (stepSet.has(d)) { if (d !== logId && typeOf(nodeEl(d)) !== 'decision') LINKS.push({ src, dst: d, edges: path }); }
      else if (d !== '$_finish' && path.length < 6) walk(d, path);
    });
    walk(src, []);
  });
  const drawLinks = () => {
    const focus = document.body.classList.contains('lf-focus');
    LINKS.forEach(({ src, dst, edges }) => {
      edges.forEach(id => { const e = $(`.react-flow__edge[data-id="${CSS.escape(id)}"]`); if (e) e.style.visibility = 'hidden'; });
      const a = visBox(src), b = visBox(dst);
      if (!a || !b || !a.width || !b.width) return;
      const g = svgEl('g', { opacity: focus ? 0.35 : 1 });
      const col = '#94a3b8';
      if (b.top >= a.bottom - 2) { // the next step is below
        const x1 = a.left + a.width / 2, x2 = b.left + b.width / 2, y1 = a.bottom + 3, y2 = b.top - 3;
        if (y2 - y1 < 10) return;
        const mid = (y1 + y2) / 2;
        g.append(svgEl('path', { d: x1 === x2 ? `M ${x1} ${y1} V ${y2 - 9}` : `M ${x1} ${y1} V ${mid} H ${x2} V ${y2 - 9}`, stroke: col, 'stroke-width': 2, fill: 'none' }),
          svgEl('polygon', { points: `${x2},${y2} ${x2 - 6},${y2 - 10} ${x2 + 6},${y2 - 10}`, fill: col }));
      } else if (b.left >= a.right - 2) { // the next step is to the right
        const y1 = a.top + a.height / 2, y2 = b.top + b.height / 2, x1 = a.right + 3, x2 = b.left - 3;
        if (x2 - x1 < 10) return;
        const mid = (x1 + x2) / 2;
        g.append(svgEl('path', { d: y1 === y2 ? `M ${x1} ${y1} H ${x2 - 9}` : `M ${x1} ${y1} H ${mid} V ${y2} H ${x2 - 9}`, stroke: col, 'stroke-width': 2, fill: 'none' }),
          svgEl('polygon', { points: `${x2},${y2} ${x2 - 10},${y2 - 6} ${x2 - 10},${y2 + 6}`, fill: col }));
      } else return;
      overlay.append(g);
    });
  };

  // A second line inside the Data in node, saying what comes in.
  let dataInOrig = null;
  const labelDataIn = () => {
    const want = KYB ? 'Business name + registration number' : FROM_KYB ? 'Diane Nicholson' : '';
    const n = logId && nodeEl(logId), sub = n && n.querySelector('.task-node-subtitle');
    if (!want || !sub) return;
    if (dataInOrig === null) dataInOrig = sub.textContent;
    if (sub.textContent !== want) sub.textContent = want;
    n.classList.add('lf-sub-on');
  };

  // "Context" node under Data in, with an arrow up into it: custom risk attributes sent with the customer.
  let contextBox = null;
  const drawContext = () => {
    contextBox = null;
    if (!logId || KYB) return; // KYB: what the business sends is a line inside the Data in node instead
    // Individual intro: once past the risk slides (score, credit card), the box goes, so it's not in the way of later
    // callouts like the injection-attack warning.
    if (!KYB) { const last = stops.findIndex(x => x.kind === 'context'); if (last >= 0 && i > last) return; }
    const a = visBox(logId);
    if (!a) return;
    const s = stops[i];
    const active = !s || (s.kind === 'step' && s.type === 'log') || s.kind === 'workflow' || s.kind === 'context';
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    // Individual intro: "Your custom risk attributes" is the heading you talk to; the example rows are faint.
    const CX = KYB ? KYB_CONTEXT : { title: 'Your custom risk attributes', attrs: CONTEXT.attrs, faint: true };
    // Sized like a step node: a heading the size of a node title, the examples smaller and faint.
    const big = Math.max(10, a.height * 0.17), hfs = big * 1.05, fs = CX.faint ? big * 0.8 : big, lh = fs * 1.45, pad = Math.max(8, a.height * 0.13);
    const kw = CX.faint ? 400 : 500, vw = CX.faint ? 500 : 700, kc = CX.faint ? '#94a3b8' : '#475569', vc = CX.faint ? '#94a3b8' : '#0f172a';
    const textW = Math.max(textWidth(CX.title, hfs, 800, font), ...CX.attrs.map(([k, v]) => textWidth(`${k}: `, fs, kw, font) + textWidth(v, fs, vw, font)));
    const w = Math.max(a.width, textW + pad * 2), h = pad * 2 + hfs * 1.4 + lh * CX.attrs.length;
    const x = a.left + a.width / 2 - w / 2, y = a.bottom + Math.max(22, a.height * 0.45);
    contextBox = { x, y, w, h };
    const col = active ? BLUE : '#94a3b8';
    const g = svgEl('g', { opacity: active || !document.body.classList.contains('lf-focus') ? 1 : 0.3 });
    const cx = a.left + a.width / 2;
    g.append(
      svgEl('path', { d: `M ${cx} ${y} V ${a.bottom + 13}`, stroke: col, 'stroke-width': 3, fill: 'none' }),
      svgEl('polygon', { points: `${cx},${a.bottom + 1} ${cx - 7},${a.bottom + 14} ${cx + 7},${a.bottom + 14}`, fill: col }),
      svgEl('rect', { x, y, width: w, height: h, rx: 10, fill: '#fff', stroke: col, 'stroke-width': 2, 'stroke-dasharray': '5 4' }),
      Object.assign(svgEl('text', { x: x + pad, y: y + pad + hfs * 0.85, style: `font: 800 ${hfs}px ${font}; fill: ${col}; letter-spacing: ${CX.faint ? 0 : '.04em'}` }), { textContent: CX.title }),
    );
    CX.attrs.forEach(([k, v], n) => {
      const ty = y + pad + hfs * 1.4 + lh * n + fs * 0.95;
      const t = svgEl('text', { x: x + pad, y: ty, style: `font: ${kw} ${fs}px ${font}; fill: ${kc}` });
      t.append(Object.assign(svgEl('tspan', {}), { textContent: `${k}: ` }), Object.assign(svgEl('tspan', { style: `font-weight:${vw}; fill:${vc}` }), { textContent: v }));
      g.append(t);
    });
    overlay.append(g);
  };

  // KYB: the owners the ownership lookup finds, drawn as person cards beside "Pick out the UBOs".
  // Pick out the UBOs: they pop in one by one. KYC on each owner: ticks, arrows into the KYC step.
  // Roll-up: each gets its risk level, arrows into the roll-up step. Hand-off: Diane is picked out.
  const drawUbos = () => {
    if (!KYB || uboStop < 0) return;
    const s = stops[i], phase = s && s.kind === 'step' ? s.type : s?.kind;
    // Before "Pick out the UBOs": only the person the trust analysis found, beside the trust step.
    const early = i < uboStop;
    if (early && (trustStop < 0 || i < trustStop)) return;
    const people = early ? UBOS.filter(p => p.trust) : UBOS.filter(p => p.trust).concat(UBOS.filter(p => !p.trust));
    const src = visBox(idOfType(early ? 'trust' : 'ubos'));
    if (!src) return;
    const live = ['trust', 'ubos', 'ubokyc', 'rollup', 'handoff'].includes(phase);
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    // Cards about the size of a step node, always to the right of the workflow (the fit keeps room there).
    const cv = $('.workflow-editor-container').getBoundingClientRect();
    // The column's right edge when a step is highlighted (drawn larger: 1.34 instead of 1.22), so the green upright
    // line and the cards always clear whichever step is current, and the cards don't shift between slides.
    const srcScale = nodeEl(idOfType(early ? 'trust' : 'ubos'))?.classList.contains('lf-cur') ? 1.34 : 1.22;
    const baseW = src.width / srcScale, colRight = (src.left + src.right) / 2 + baseW * 1.34 / 2;
    // Spacing: column → green upright (room for a clear arrow back into the step) → cards.
    const busGap = Math.max(32, baseW * 0.14), cardGap = Math.max(22, baseW * 0.1), gapX = busGap + cardGap;
    const x = colRight + gapX, side = 1;
    const room = cv.right - 10 - x;
    let fs = Math.max(10, src.height * 0.23);
    const subs = p => [p.role, p.via || p.role, p.flag ? `✓ ID  ✓ Fraud  ⚠ ${p.flag}` : '✓ ID  ✓ Fraud  ✓ AML', `● ${p.level || 'Low'} risk`];
    const need = f => { const sf = f * 0.82, pd = f * 0.55, h = pd * 2 + f * 1.15 + sf * 1.25;
      return pd * 2.6 + h * 0.6 + Math.max(...people.map(p => Math.max(textWidth(`${p.first} ${p.last}`, f, 700, font), ...subs(p).map(t => textWidth(t, sf, 600, font))))); };
    while (fs > 8 && need(fs) > room) fs -= 0.5; // shrink to fit the space on the right
    const sfs = fs * 0.82, pad = fs * 0.55;
    const ch = pad * 2 + fs * 1.15 + sfs * 1.25, gap = fs * 0.5;
    const cw = Math.min(Math.max(need(fs), src.width * 0.75), Math.max(room, need(fs)));
    const totalH = people.length * ch + (people.length - 1) * gap;
    const y0 = src.top + src.height / 2 - totalH / 2;
    const into = phase === 'ubokyc' ? visBox(idOfType('ubokyc')) : phase === 'rollup' ? visBox(idOfType('rollup')) : null;
    if (!overlay.querySelector('#lf-shadow')) {
      const defs = svgEl('defs', {}), filt = svgEl('filter', { id: 'lf-shadow', x: '-20%', y: '-20%', width: '140%', height: '160%' });
      filt.append(svgEl('feDropShadow', { dx: 0, dy: 2, stdDeviation: 3, 'flood-color': '#0f172a', 'flood-opacity': 0.12 }));
      defs.append(filt); overlay.append(defs);
    }
    const status = early ? 'found' : i > uboStop + 1 ? (i >= stops.findIndex(x => x.type === 'rollup') ? 'risk' : 'checked') : phase === 'ubokyc' ? 'checked' : 'found';
    const joining = !early && (phase === 'ubos' || phase === 'ubokyc');
    const busX = colRight + busGap; // the green lines' shared upright, between the workflow and the cards
    people.forEach(({ first, last, role, via, trust, flag, level }, n) => {
      const warn = !!flag && (status === 'checked' || status === 'risk'); // Diane, from the KYC result on
      const y = y0 + n * (ch + gap), cy = y + ch / 2;
      const picked = phase === 'handoff' && first === UBOS[0].first && last === UBOS[0].last;
      const on = live && (phase !== 'handoff' || picked);
      const col = on ? BLUE : '#94a3b8';
      const g = svgEl('g', { opacity: on || !document.body.classList.contains('lf-focus') ? 1 : 0.35 });
      if (phase === 'ubos' || phase === 'trust') { g.setAttribute('class', 'lf-pop'); g.setAttribute('style', `animation-delay:${0.2 + n * 0.35}s`); }
      // From the step out to the card.
      const sx = side > 0 ? src.right + 4 : src.left - 4, ex = side > 0 ? x - 2 : x + cw + 2, mx = (sx + ex) / 2;
      if (!into && !(trust && joining)) g.append(svgEl('path', { d: `M ${sx} ${src.top + src.height / 2} H ${mx} V ${cy} H ${ex}`, stroke: col, 'stroke-width': 2, fill: 'none', 'stroke-dasharray': phase === 'ubos' || phase === 'trust' ? '6 6' : '', class: phase === 'ubos' || phase === 'trust' ? 'lf-draw' : '' }));
      // Card: initials, name, and what we know so far.
      g.append(svgEl('rect', { x, y, width: cw, height: ch, rx: 12, fill: picked ? '#eff6ff' : warn ? '#fffbeb' : '#fff', stroke: warn && on ? TRAFFIC.amber : col, 'stroke-width': picked || warn ? 3 : 2, filter: 'url(#lf-shadow)' }));
      const r = ch * 0.3, ax = x + pad + r;
      g.append(svgEl('circle', { cx: ax, cy, r, fill: on ? BLUE : '#cbd5e1' }));
      g.append(Object.assign(svgEl('text', { x: ax, y: cy + fs * 0.33, 'text-anchor': 'middle', style: `font: 700 ${fs * 0.85}px ${font}; fill: #fff` }), { textContent: first[0] + last[0] }));
      const tx = ax + r + pad * 0.8;
      g.append(Object.assign(svgEl('text', { x: tx, y: y + pad + fs * 0.95, style: `font: 700 ${fs}px ${font}; fill: #0f172a` }), { textContent: `${first} ${last}` }));
      const sub = svgEl('text', { x: tx, y: y + pad + fs * 1.2 + sfs * 1.05, style: `font: 600 ${sfs}px ${font}; fill: #64748b` });
      if (status === 'found') sub.textContent = early || !via ? role : via;
      else if (status === 'checked' && flag) sub.append(Object.assign(svgEl('tspan', { style: `fill:${TRAFFIC.green}` }), { textContent: '✓ ID  ✓ Fraud  ' }),
        Object.assign(svgEl('tspan', { style: `fill:${TRAFFIC.amber};font-weight:700` }), { textContent: `⚠ ${flag}` }));
      else if (status === 'checked') sub.append(Object.assign(svgEl('tspan', { style: `fill:${TRAFFIC.green}` }), { textContent: '✓ ID  ✓ Fraud  ✓ AML' }));
      else sub.append(Object.assign(svgEl('tspan', { style: `fill:${level === 'Medium' ? TRAFFIC.amber : TRAFFIC.green}` }), { textContent: '● ' }),
        Object.assign(svgEl('tspan', { style: level === 'Medium' ? `fill:${TRAFFIC.amber};font-weight:700` : '' }), { textContent: `${level || 'Low'} risk` }));
      g.append(sub);
      // Into the KYC step, or the roll-up step.
      if (into) g.append(svgEl('path', { d: `M ${x} ${cy} H ${busX}`, stroke: warn ? TRAFFIC.amber : TRAFFIC.green, 'stroke-width': 2.5, fill: 'none', 'stroke-linecap': 'round' }));
      overlay.append(g);
    });
    // The trust's person (top card) joins the owners from the trust step: a short dashed line out of the trust step,
    // down the gap just left of the cards, and into the card. It sits nearer the cards than the other cards' lines.
    const tIdx = people.findIndex(p => p.trust), tb = visBox(idOfType('trust'));
    if (joining && tIdx >= 0 && tb) {
      const top = y0 + tIdx * (ch + gap), cy = top + ch / 2;
      const sx = tb.right + 4, ty = tb.top + tb.height / 2, head = 8, half = 4.5;
      const g = svgEl('g', { class: 'lf-pop', style: `animation-delay:${phase === 'ubos' ? 0.2 : 0}s` });
      let d, tip, label;
      if (ty < top - head - 10) {
        // Room above the card: across from the trust step, then down onto the top of the card.
        const lx = x + Math.min(cw * 0.3, ch * 1.1);
        d = `M ${sx} ${ty} H ${lx} V ${top - head}`;
        tip = `${lx},${top - 1} ${lx - half},${top - head} ${lx + half},${top - head}`;
        label = { x: sx + 8, y: ty - 6 };
      } else {
        // No room above: down the gap left of the cards and in from the side, with a line longer than the arrowhead.
        const lane = x - Math.max(head + 8, cardGap * 0.7);
        d = `M ${sx} ${ty} H ${lane} V ${cy} H ${x - head}`;
        tip = `${x - 1},${cy} ${x - head},${cy - half} ${x - head},${cy + half}`;
        label = { x: lane + 6, y: ty - 6 };
      }
      g.append(
        svgEl('path', { d, stroke: BLUE, 'stroke-width': 2, fill: 'none', class: 'lf-draw' }),
        svgEl('polygon', { points: tip, fill: BLUE }),
        Object.assign(svgEl('text', { x: label.x, y: label.y, style: `font: 600 ${sfs}px ${font}; fill: ${BLUE}` }), { textContent: 'from the trust' }),
      );
      overlay.append(g);
    }
    if (into) {
      // The cards join one upright line, which turns into the side of the step with a single arrow. All solid, so it
      // reads as one shape; drawn once the step has finished growing (see render), so the arrow meets its edge.
      const iy = into.top + into.height / 2, tip = into.right + 2, head = 12;
      const yTop = Math.min(y0 + ch / 2, iy), yBot = Math.max(y0 + totalH - ch / 2, iy);
      overlay.append(
        svgEl('path', { d: `M ${busX} ${yTop} V ${yBot}`, stroke: TRAFFIC.green, 'stroke-width': 2.5, fill: 'none', 'stroke-linecap': 'round' }),
        svgEl('path', { d: `M ${busX} ${iy} H ${tip + head - 1}`, stroke: TRAFFIC.green, 'stroke-width': 2.5, fill: 'none' }),
        svgEl('polygon', { points: `${tip},${iy} ${tip + head},${iy - 6.5} ${tip + head},${iy + 6.5}`, fill: TRAFFIC.green }),
      );
    }
  };

  // The outcomes, left to right in risk order. The canvas's own branch lines and labels are hidden
  // (they can't follow the moved nodes), and these connectors are drawn instead.
  const OUTCOMES = [['pass', 'LOW', TRAFFIC.green], ['review', 'MEDIUM', TRAFFIC.amber], ['fail', 'HIGH', TRAFFIC.red]];
  const outcomeId = k => flowIds.find(id => typeOf(nodeEl(id)) === 'decision' && id.includes('_' + k));
  const branchesOk = () => !!idOfType('branch') && OUTCOMES.every(([k]) => outcomeId(k));
  const drawBranches = () => {
    if (!branchesOk()) return;
    const b = visBox(idOfType('branch'));
    const outs = OUTCOMES.map(([k, label, c]) => ({ r: visBox(outcomeId(k)), label, c }));
    if (!b || outs.some(o => !o.r)) return;
    const s = stops[i];
    const active = !document.body.classList.contains('lf-focus') || (s && ((s.kind === 'step' && (s.type === 'branch' || s.type === 'decision')) || s.kind === 'risk'));
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const g = svgEl('g', { opacity: active ? 1 : 0.35 });
    const top = Math.min(...outs.map(o => o.r.top)), cx = b.left + b.width / 2;
    const busY = b.bottom + (top - b.bottom) * 0.3;
    const fs = Math.max(10, Math.min(16, outs[0].r.height * 0.24)), padX = fs * 0.6, chH = fs * 1.7;
    g.append(svgEl('path', { d: `M ${cx} ${b.bottom} V ${busY}`, stroke: '#94a3b8', 'stroke-width': 2, fill: 'none' }));
    outs.forEach(o => {
      const x = o.r.left + o.r.width / 2, ly = busY + (top - busY) * 0.55;
      // KYB, once the walkthrough reaches the outcome: only the business's level (medium) stays bright.
      const dim = KYB && active && document.body.classList.contains('lf-focus') && o.label !== KYB_LEVEL.toUpperCase();
      const og = svgEl('g', { opacity: dim ? 0.3 : 1 });
      g.append(og);
      og.append(
        svgEl('path', { d: `M ${cx} ${busY} H ${x} V ${o.r.top - 12}`, stroke: o.c, 'stroke-width': 2, fill: 'none' }),
        svgEl('polygon', { points: `${x},${o.r.top - 1} ${x - 6},${o.r.top - 12} ${x + 6},${o.r.top - 12}`, fill: o.c }),
      );
      const w = textWidth(o.label, fs, 700, font) + padX * 2;
      og.append(
        svgEl('rect', { x: x - w / 2, y: ly - chH / 2, width: w, height: chH, rx: chH / 2, fill: o.c }),
        Object.assign(svgEl('text', { x, y: ly + fs * 0.35, 'text-anchor': 'middle', style: `font: 700 ${fs}px ${font}; fill: #fff` }), { textContent: o.label }),
      );
    });
    overlay.append(g);
  };

  // Booth Corporation, below the workflow: its risk goes from low to medium because Diane, one of its owners, is now
  // medium risk. The change happens a moment after the slide opens.
  let businessAt = 0;
  // A small strip in the space under the outcomes (the workflow doesn't move): Booth Corporation's four owners, all
  // low risk, then an arrow to the business. After a moment Diane turns medium, then the business turns medium with her.
  const drawBusiness = () => {
    if (stops[i]?.kind !== 'business') return;
    const rk = visBox(idOfType('risk'));
    const outs = flowIds.filter(id => typeOf(nodeEl(id)) === 'decision').map(visBox).filter(Boolean);
    if (!rk) return;
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const cv = $('.workflow-editor-container').getBoundingClientRect();
    const t = Date.now() - businessAt, dianeMoved = t > 1000, boothMoved = t > 2100;
    if (!boothMoved) timers.push(setTimeout(redraw, (dianeMoved ? 2150 : 1050) - t));
    const people = UBOS.filter(p => !p.trust).concat(UBOS.filter(p => p.trust)); // Diane first
    const isDiane = p => p.first === 'Diane';
    const level = hot => hot ? ['Medium', TRAFFIC.amber] : ['Low', TRAFFIC.green];

    // One row: four owner cards, a gap, then the business card. Small, and shrunk further to fit the canvas width.
    let fs = 12;
    const nameW = f => Math.max(...people.map(p => textWidth(`${p.first} ${p.last}`, f, 700, font)));
    const widths = f => { const cw = nameW(f) + f * 1.4, bw = textWidth('Booth Corporation', f, 800, font) + f * 1.6; return { cw, bw, gap: f * 0.6, gapB: f * 2.6 }; };
    const total = f => { const w = widths(f); return w.cw * 4 + w.gap * 3 + w.gapB + w.bw; };
    while (fs > 8 && total(fs) > cv.width * 0.92) fs -= 0.5;
    const { cw, bw, gap, gapB } = widths(fs), sfs = fs * 0.85, ch = fs * 2.75;
    const rowW = total(fs), cx = cv.left + cv.width / 2, x0 = cx - rowW / 2;
    const below = Math.max(rk.bottom, ...outs.map(r => r.bottom));
    let y = below + Math.max(22, fs * 2.2);
    y = Math.min(y, cv.bottom - ch - Math.max(18, fs * 1.8) - 12); // keep it (and the line under it) on screen
    const busY = y + ch + Math.max(18, fs * 1.8), bx = x0 + rowW - bw; // deep enough for a clear arrow tail into Booth

    const g = svgEl('g', {});
    g.append(Object.assign(svgEl('text', { x: x0, y: y - fs * 0.5, style: `font: 700 ${sfs * 0.9}px ${font}; fill: #94a3b8; letter-spacing: .06em` }), { textContent: "BOOTH CORPORATION'S OWNERS" }));
    // Lines: grey ones first, then Diane's (amber once she moves) on top, so nothing covers it.
    const drop = (p, n) => { const px = x0 + n * (cw + gap) + cw / 2; return `M ${px} ${y + ch} V ${busY} H ${bx + bw / 2} V ${y + ch + 8}`; };
    people.forEach((p, n) => { if (!(isDiane(p) && dianeMoved)) g.append(svgEl('path', { d: drop(p, n), stroke: '#cbd5e1', 'stroke-width': 1.5, fill: 'none' })); });
    const hotLine = dianeMoved ? TRAFFIC.amber : '#cbd5e1';
    people.forEach((p, n) => { if (isDiane(p) && dianeMoved) g.append(svgEl('path', { d: drop(p, n), stroke: TRAFFIC.amber, 'stroke-width': 2.5, fill: 'none' })); });
    const ax = bx + bw / 2, ay = y + ch;
    g.append(svgEl('polygon', { points: `${ax},${ay + 1} ${ax - 4},${ay + 8} ${ax + 4},${ay + 8}`, fill: hotLine }));

    const card = (x, w, title, [lvl, colour], strong, pop) => {
      const c = svgEl('g', pop ? { class: 'lf-pop' } : {});
      c.append(
        svgEl('rect', { x, y, width: w, height: ch, rx: 8, fill: '#fff', stroke: colour, 'stroke-width': strong ? 2.5 : 1.5 }),
        Object.assign(svgEl('text', { x: x + w / 2, y: y + fs * 1.15, 'text-anchor': 'middle', style: `font: ${strong ? 800 : 700} ${fs}px ${font}; fill: #0f172a` }), { textContent: title }),
        Object.assign(svgEl('text', { x: x + w / 2, y: y + fs * 1.15 + sfs * 1.25, 'text-anchor': 'middle', style: `font: 700 ${sfs}px ${font}; fill: ${colour}` }), { textContent: `● ${lvl}` }),
      );
      return c;
    };
    people.forEach((p, n) => g.append(card(x0 + n * (cw + gap), cw, `${p.first} ${p.last}`, level(isDiane(p) && dianeMoved), isDiane(p) && dianeMoved, isDiane(p) && dianeMoved)));
    g.append(card(bx, bw, 'Booth Corporation', level(boothMoved), true, boothMoved));
    overlay.append(g);
  };

  // Traffic lights on the canvas: the risk branch labels go green / amber / red.
  const paintTraffic = () => {
    const colourOf = t => /^LOW$/i.test(t) ? TRAFFIC.green : /^MEDIUM$/i.test(t) ? TRAFFIC.amber : /HIGH|UNACCEPTABLE/i.test(t) ? TRAFFIC.red : null;
    $$('.react-flow__edgelabel-renderer *').forEach(e => {
      if (e.children.length) return;
      // Three levels in the story (low, medium, high): the workflow's "HIGH or UNACCEPTABLE" label reads HIGH on screen.
      if (/^HIGH or UNACCEPTABLE$/i.test(e.textContent.trim())) e.textContent = 'HIGH';
      const c = colourOf(e.textContent.trim());
      if (!c) return;
      const chip = e.parentElement && !e.parentElement.classList.contains('react-flow__edgelabel-renderer') ? e.parentElement : e;
      chip.style.setProperty('background', c, 'important');
      chip.style.setProperty('border-color', c, 'important');
      chip.style.setProperty('color', '#fff', 'important');
      e.style.setProperty('color', '#fff', 'important');
    });
  };

  // Dashed outline that hugs the workflow's shape: narrow around the column of checks,
  // widening only where it branches out to the outcomes, so "Data in" stays outside it.
  const drawFrame = () => {
    const col = flowIds.filter(id => typeOf(nodeEl(id)) !== 'decision').map(visBox).filter(Boolean);
    const outs = flowIds.filter(id => typeOf(nodeEl(id)) === 'decision').map(visBox).filter(Boolean);
    if (!col.length) return;
    const pad = Math.max(14, col[0].height * 0.3);
    const cl = Math.min(...col.map(r => r.left)) - pad, cr = Math.max(...col.map(r => r.right)) + pad;
    const top = Math.min(...col.map(r => r.top)) - pad;
    const colBottom = Math.max(...col.map(r => r.bottom)) + pad * 0.6;
    const all = col.concat(outs);
    const wl = Math.min(...all.map(r => r.left)) - pad, wr = Math.max(...all.map(r => r.right)) + pad;
    const bottom = Math.max(...all.map(r => r.bottom)) + pad;
    const d = outs.length
      ? `M ${cl} ${top} H ${cr} V ${colBottom} H ${wr} V ${bottom} H ${wl} V ${colBottom} H ${cl} Z`
      : `M ${cl} ${top} H ${cr} V ${bottom} H ${cl} Z`;
    const fs = Math.max(12, col[0].height * 0.26);
    overlay.append(
      svgEl('path', { d, fill: 'rgba(47,91,234,.04)', stroke: BLUE, 'stroke-width': 2.5, 'stroke-linejoin': 'round', class: 'lf-draw' }),
      Object.assign(svgEl('text', { x: cl + 2, y: top - fs * 0.6, style: `font: 700 ${fs}px system-ui, sans-serif; fill: ${BLUE}` }), { textContent: 'FrankieOne workflow' }),
    );
  };

  // Points badges beside each check, appearing one by one, then the total on Risk assessment.
  // Every badge has the same design: the points on top, the reason underneath in smaller text.
  const measureCtx = document.createElement('canvas').getContext('2d');
  const drawScore = (withContext = false) => {
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const measure = (t, size, weight) => { measureCtx.font = `${weight} ${size}px ${font}`; return measureCtx.measureText(t).width; };
    const items = scored.map(x => ({ r: visBox(x.id), pts: POINTS[x.t][0], why: POINTS[x.t][1] })).filter(x => x.r);
    const rr = visBox(idOfType('risk'));
    if (!items.length) return;
    const ref = items[0].r;
    const fs = Math.max(13, ref.height * 0.34);          // points
    let sfs = Math.max(10, fs * 0.66);                     // reason
    const padX = fs * 0.7, padY = fs * 0.42, gap = fs * 0.18;
    const x = Math.max(...items.map(i => i.r.right), rr ? rr.right : 0) + Math.max(12, ref.width * 0.07);
    const room = $('.workflow-editor-container').getBoundingClientRect().right - x - 10;
    const tot = withContext ? totalCC : total, bd = withContext ? bandCC : band;
    const lines = items.map(i => [`+${i.pts}`, i.why]).concat([[`= ${tot}`, `${bd[1]} risk`], [`+${CONTEXT.points}`, CONTEXT.why]]);
    const need = sz => Math.max(...lines.map(([a, b]) => Math.max(measure(a, fs, 800), measure(b, sz, 500)))) + padX * 2;
    let w = need(sfs);
    if (w > room) { sfs = Math.max(9, sfs * (room - padX * 2) / (w - padX * 2)); w = Math.min(room, need(sfs)); }
    const h = padY * 2 + fs + gap + sfs * 1.15;
    const rx = Math.min(12, h * 0.3);

    // Soft drop shadow.
    const defs = svgEl('defs', {});
    const filt = svgEl('filter', { id: 'lf-shadow', x: '-20%', y: '-20%', width: '140%', height: '160%' });
    filt.append(svgEl('feDropShadow', { dx: 0, dy: 2, stdDeviation: 3, 'flood-color': '#0f172a', 'flood-opacity': 0.12 }));
    defs.append(filt);
    overlay.append(defs);

    const badge = (r, top, bottom, look, delay) => {
      const y = r.top + r.height / 2 - h / 2;
      const g = svgEl('g', { class: 'lf-pop', style: `animation-delay:${delay}s` });
      const text = (t, ty, size, weight, fill) => Object.assign(svgEl('text', { x: x + padX, y: ty, style: `font: ${weight} ${size}px ${font}; fill: ${fill}` }), { textContent: t });
      g.append(
        svgEl('rect', { x, y, width: w, height: h, rx, fill: look.fill, stroke: look.stroke, 'stroke-width': 1.5, filter: 'url(#lf-shadow)' }),
        text(top, y + padY + fs * 0.82, fs, 800, look.main),
        text(bottom, y + padY + fs + gap + sfs * 0.9, sfs, 500, look.sub),
      );
      overlay.append(g);
    };
    const ORANGE = { fill: '#fff7ed', stroke: '#fb923c', main: '#f97316', sub: '#475569' };
    const GREY = { fill: '#f8fafc', stroke: '#cbd5e1', main: '#64748b', sub: '#64748b' };
    // On the credit card slide the check badges are already known, so they appear at once and the product's
    // badge pops in under the context node, then the new total.
    items.forEach((it, k) => badge(it.r, `+${it.pts}`, it.why, it.pts > 0 ? ORANGE : GREY, withContext ? 0 : 0.15 + k * 0.45));
    if (withContext && contextBox) {
      const cb = contextBox, bx = cb.x + cb.w / 2 - w / 2, by = cb.y + cb.h + 12;
      const g = svgEl('g', { class: 'lf-pop', style: 'animation-delay:.3s' });
      const text = (t, ty, size, weight, fill) => Object.assign(svgEl('text', { x: bx + padX, y: ty, style: `font: ${weight} ${size}px ${font}; fill: ${fill}` }), { textContent: t });
      g.append(
        svgEl('rect', { x: bx, y: by, width: w, height: h, rx, fill: ORANGE.fill, stroke: ORANGE.stroke, 'stroke-width': 1.5, filter: 'url(#lf-shadow)' }),
        text(`+${CONTEXT.points}`, by + padY + fs * 0.82, fs, 800, ORANGE.main),
        text(CONTEXT.why, by + padY + fs + gap + sfs * 0.9, sfs, 500, ORANGE.sub),
      );
      overlay.append(g);
    }
    if (rr) badge(rr, `= ${tot}`, `${bd[1]} risk`, { fill: bd[3], stroke: bd[3], main: '#fff', sub: 'rgba(255,255,255,.9)' }, withContext ? 0.9 : 0.15 + items.length * 0.45 + 0.2);
  };

  const drawCallout = (id, top, bottom, look) => {
    const r = visBox(id); if (!r) return;
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const measure = (t, size, weight) => { measureCtx.font = `${weight} ${size}px ${font}`; return measureCtx.measureText(t).width; };
    const fs = Math.max(12, r.height * 0.3); let sfs = Math.max(10, fs * 0.72);
    const padX = fs * 0.7, padY = fs * 0.42, gap = fs * 0.18;
    const cv = $('.workflow-editor-container').getBoundingClientRect(), gapX = Math.max(12, r.width * 0.07);
    const roomR = cv.right - r.right - gapX - 10, roomL = r.left - cv.left - gapX - 10;
    const need = sz => Math.max(measure(top, fs, 800), measure(bottom, sz, 500)) + padX * 2;
    const left = need(sfs) > roomR && roomL > roomR;
    const room = left ? roomL : roomR;
    let w = need(sfs), tfs = fs;
    if (w > room) { const k = Math.max(0.6, (room - padX * 2) / (w - padX * 2)); sfs = Math.max(9, sfs * k); tfs = Math.max(10, fs * k); w = Math.min(room, Math.max(measure(top, tfs, 800), measure(bottom, sfs, 500)) + padX * 2); }
    const h = padY * 2 + tfs + gap + sfs * 1.15, y = r.top + r.height / 2 - h / 2;
    const x = left ? r.left - gapX - w : r.right + gapX;
    const g = svgEl('g', { class: 'lf-pop', style: 'animation-delay:.25s' });
    const text = (t, ty, size, weight, fill) => Object.assign(svgEl('text', { x: x + padX, y: ty, style: `font: ${weight} ${size}px ${font}; fill: ${fill}` }), { textContent: t });
    g.append(
      svgEl('path', { d: left ? `M ${r.left - 2} ${r.top + r.height / 2} H ${x + w}` : `M ${r.right + 2} ${r.top + r.height / 2} H ${x}`, stroke: look.stroke, 'stroke-width': 2, fill: 'none' }),
      svgEl('rect', { x, y, width: w, height: h, rx: Math.min(12, h * 0.3), fill: look.fill, stroke: look.stroke, 'stroke-width': 1.5 }),
      text(top, y + padY + tfs * 0.82, tfs, 800, look.main),
      text(bottom, y + padY + tfs + gap + sfs * 0.9, sfs, 500, look.sub),
    );
    overlay.append(g);
  };
  const drawBridge = () => {
    const s = stops[i], idv = idOfType('idv');
    if (!s || s.kind !== 'bridge' || !idv || s.q < 2) return;
    if (s.q === 2) drawCallout(idv, '⚠ Injection attacks', 'Deepfake selfies are getting through', { fill: '#fef2f2', stroke: '#f87171', main: '#dc2626', sub: '#475569' });
    // Q3: the fix is switching the biometric provider, shown as the provider pill flicking Incode → Daon (as on the
    // "Switch providers in minutes" slide). Once simulated, it's already switched.
    else drawSwitch(idv, 'incode', 'daon', s.sim ? 0 : 0.8);
  };

  // "Switch providers": a provider pill on the right of a step, showing one logo, that flicks up to the next one
  // and turns green. Drawn on the canvas, so it's the step itself that changes provider.
  const SWITCHES = [['idv', 'incode', 'daon', 1.3], ['kyc', 'experian', 'equifax', 2.6]]; // [step, from, to, seconds before it flicks]
  const drawSwitch = (id, from, to, delay) => {
    const r = visBox(id); if (!r || !VENDOR_LOGOS[from] || !VENDOR_LOGOS[to]) return;
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const h = Math.max(30, r.height * 0.72), w = h * 2.9, gapX = Math.max(14, r.width * 0.08);
    const cv = $('.workflow-editor-container').getBoundingClientRect();
    const left = cv.right - r.right - gapX - 10 < w && r.left - cv.left - gapX - 10 > w;
    const x = left ? r.left - gapX - w : r.right + gapX, y = r.top + r.height / 2 - h / 2, cy = y + h / 2;
    const clip = `lf-clip-${id.replace(/\W/g, '')}`;
    const pad = h * 0.2, lw = w - pad * 2, lh = h - pad * 2;
    const logo = (k, dy) => svgEl('image', { href: VENDOR_LOGOS[k], x: x + pad, y: y + pad + dy, width: lw, height: lh, preserveAspectRatio: 'xMidYMid meet' });
    const reel = svgEl('g', { class: 'lf-reel', style: `--h:${-h}px;animation-delay:${delay}s` });
    reel.append(logo(from, 0), logo(to, h));
    const defs = svgEl('defs', {}); const cp = svgEl('clipPath', { id: clip }); cp.append(svgEl('rect', { x, y, width: w, height: h, rx: 10 })); defs.append(cp);
    const win = svgEl('g', { 'clip-path': `url(#${clip})` }); win.append(reel);
    const tag = (t, cls) => Object.assign(svgEl('text', { x: x + w / 2, y: y - 7, 'text-anchor': 'middle', class: cls,
      style: `font: 700 ${Math.max(10, h * 0.26)}px ${font};letter-spacing:.06em;animation-delay:${delay}s` }), { textContent: t });
    const g = svgEl('g', { class: 'lf-pop', style: 'animation-delay:.2s' });
    g.append(defs,
      svgEl('path', { d: left ? `M ${r.left - 2} ${cy} H ${x + w}` : `M ${r.right + 2} ${cy} H ${x}`, class: 'lf-swline', 'stroke-width': 2, fill: 'none', style: `animation-delay:${delay}s` }),
      svgEl('rect', { x, y, width: w, height: h, rx: 10, fill: '#fff', class: 'lf-swbox', 'stroke-width': 2, style: `animation-delay:${delay}s` }),
      win, tag('PROVIDER', 'lf-swtag'), tag('✓ SWITCHED', 'lf-swdone'));
    overlay.append(g);
  };

  const redraw = () => {
    overlay.innerHTML = '';
    drawLinks();
    drawDataIn();
    drawContext();
    drawUbos();
    drawBranches();
    drawBusiness();
    labelDataIn();
    paintTraffic();
    const k = stops[i]?.kind;
    if (k === 'workflow') drawFrame();
    if (k === 'whatif') drawBypass();
    if (k === 'score') drawScore();
    if (k === 'context') drawScore(true);
    if (k === 'bridge') drawBridge();
    if (k === 'switch') SWITCHES.forEach(([t, a, b, d]) => { const id = idOfType(t); if (id) drawSwitch(id, a, b, d); });
  };

  // ---- Render ----
  let i = -1;
  // Where → and ← stop inside this intro (past them, the shell moves on). With the questions split off (SPLIT), the
  // walkthrough ends before the first question; the shell's kyc-future stop opens the questions with segment().
  const firstBridge = stops.findIndex(x => x.kind === 'bridge');
  let lo = -1, hi = SPLIT && firstBridge >= 0 ? firstBridge - 1 : stops.length - 1;
  const bar = () => `<div class="lf-steps">${stops.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><div class="lf-help">← → step · O overview · P card · Esc exit</div>`;

  // Balance meter for the three questions: Q1 balanced; Q2 fraud gets through (alert);
  // Q3 proposes switching to an alternate biometric vendor with a Simulate button; pressing it runs the "after recalibration" meter.
  let meter = null, simTimer = null, meterBottom = 0;
  const METER_ENDS = '<div class="lf-ends"><span>Too strict</span><span>Too open</span></div>';
  const resetSim = () => {
    if (!meter) return;
    clearTimeout(simTimer);
    meter.classList.remove('sim');
    const b = meter.querySelector('.lf-sim'), n2 = meter.querySelector('.lf-m2 .lf-bar i'), bar2 = meter.querySelector('.lf-m2 .lf-bar'), c2 = meter.querySelector('.lf-m2 .lf-mh span');
    b.className = 'lf-sim'; b.textContent = '▶ Simulate';
    n2.style.left = '82%'; bar2.classList.remove('running');
    c2.textContent = 'Simulating…'; c2.style.color = '#64748b';
  };
  const runSim = () => {
    if (!meter || meter.classList.contains('sim')) return;
    const b = meter.querySelector('.lf-sim'), n2 = meter.querySelector('.lf-m2 .lf-bar i'), bar2 = meter.querySelector('.lf-m2 .lf-bar'), c2 = meter.querySelector('.lf-m2 .lf-mh span');
    b.classList.add('pressed');
    setTimeout(() => {
      b.classList.remove('pressed'); b.classList.add('running'); b.textContent = 'Simulating…';
      meter.classList.add('sim');
      n2.style.left = '82%'; bar2.classList.add('running');
      c2.textContent = 'Simulating…'; c2.style.color = '#64748b';
      simTimer = setTimeout(() => {
        bar2.classList.remove('running'); n2.style.left = '47%';
        c2.textContent = 'Back in balance'; c2.style.color = '#15803d';
        b.classList.remove('running'); b.classList.add('done'); b.textContent = '✓ Simulated';
      }, 1800);
    }, 350);
  };
  const showMeter = (q, sim) => {
    if (!meter) {
      meter = document.createElement('div');
      meter.id = 'lf-meter';
      meter.innerHTML = `
        <div class="lf-alertrow"><b>⚠ FrankieOne alert</b><span>Fraud has found a way through the Face Match, Liveness & Document Check.</span></div>
        <div class="lf-m lf-m1"><div class="lf-mh"><b>Today</b><span></span></div><div class="lf-bar"><i style="left:28%"></i></div>${METER_ENDS}
          <div class="lf-proposal"><span><b>Proposed:</b> switch to an alternate biometric vendor for stronger deepfake detection</span><button class="lf-sim" type="button">▶ Simulate</button></div></div>
        <div class="lf-m lf-m2"><div class="lf-mh"><b>After recalibration</b><span></span></div><div class="lf-bar"><i style="left:82%"></i></div>${METER_ENDS}</div>`;
      document.body.appendChild(meter);
      // Its largest size (alert, proposal and the "after" meter all showing), measured once: the workflow moves
      // down once to make room for it, and stays put as the three questions build up.
      meter.classList.add('q2', 'q3', 'sim');
      meterBottom = meter.offsetTop + meter.offsetHeight;
      meter.classList.remove('q2', 'q3', 'sim');
      requestAnimationFrame(() => meter.classList.add('on'));
      // Clicking Simulate does the same as pressing → on the proposal.
      meter.querySelector('.lf-sim').addEventListener('click', () => {
        const cur = stops[i];
        if (cur?.kind === 'bridge' && cur.q === 3 && !cur.sim) { i += 1; render(); }
      });
      resetSim();
    }
    const n1 = meter.querySelector('.lf-m1 .lf-bar i'), c1 = meter.querySelector('.lf-m1 .lf-mh span');
    setTimeout(() => { n1.style.left = q >= 2 ? '82%' : '50%'; }, 60);
    c1.textContent = q >= 2 ? 'Fraud has found a way through' : 'Easy for good customers, hard on fraud';
    c1.style.color = q >= 2 ? '#dc2626' : '#15803d';
    meter.classList.toggle('q2', q >= 2);
    meter.classList.toggle('q3', q >= 3);
    if (sim) runSim(); else resetSim();
  };
  const hideMeter = () => { if (meter) { clearTimeout(simTimer); meter.remove(); meter = null; } };
  const meterReserve = R => meter ? Math.max(0, meterBottom - R.top + 18) : 0;

  let lastStop = null;
  const render = () => {
    clearFx();
    const s = stops[i];
    const prev = lastStop; lastStop = s;
    const meterKey = x => (x?.kind === 'bridge' && !x.noMeter) ? 'q' + x.q + (x.sim ? 's' : '') : '';
    if (!meterKey(s)) hideMeter();
    $$('.react-flow__node.lf-alert, .react-flow__node.lf-fixed').forEach(n => n.classList.remove('lf-alert', 'lf-fixed'));
    // Re-fit when the meter appears, changes size or goes away.
    // Re-fit only when the meter appears or goes (its room is reserved at full size, so the questions don't move it).
    const hasMeter = x => !!meterKey(x);
    if (hasMeter(s) !== hasMeter(prev)) timers.push(setTimeout(fit, 30));
    if (!s) {
      document.body.classList.remove('lf-focus');
      panel.innerHTML = KYB
        ? `<div class="lf-kicker">${AFTER_KYC ? 'It works the same for businesses' : 'FrankieOne'}</div><div class="lf-title">How business onboarding works</div><div class="lf-sub">One workflow: the business, the people behind it, and the decision.</div>`
        : `<div class="lf-kicker">FrankieOne</div><div class="lf-title">How onboarding works</div><div class="lf-sub">One workflow, from the moment your data arrives to the decision.</div>`;
    } else if (s.kind === 'step') {
      document.body.classList.add('lf-focus');
      // KYB outcome: only the medium (review) result, where Booth Corporation lands.
      highlight(KYB && s.type === 'decision' ? s.ids.filter(id => id.includes('_review')).concat(s.ids.length && !s.ids.some(id => id.includes('_review')) ? s.ids : []) : s.ids);
      const [title, sub] = CAP[s.type] || [s.name, ''];
      const nodeLabel = s.type === 'decision' ? 'Pass · Review · Fail' : s.outcomes ? `${s.name} → Pass · Review · Fail` : s.name;
      const n = stops.slice(0, i + 1).filter(x => x.kind === 'step').length;
      const kicker = s.type === 'log' ? 'Before the workflow' : `Step ${n - (logId ? 1 : 0)} of ${stepCount - (logId ? 1 : 0)}`;
      const dot = c => `<i class="lf-dot" style="background:${c}"></i>`;
      // KYB: the business came out medium (Diane's PEP match), so Medium → review is the one lit; the others are dimmed.
      const lit = lv => !KYB || lv === KYB_LEVEL ? '' : ' style="opacity:.3"';
      const lights = `<div class="lf-lights"><div${lit('Low')}>${dot(TRAFFIC.green)}<b>Low</b><small>→ pass</small></div><div${lit('Medium')}>${dot(TRAFFIC.amber)}<b>Medium</b><small>→ your team reviews</small></div><div${lit('High')}>${dot(TRAFFIC.red)}<b>High</b><small>→ fail</small></div></div>`;
      const body = s.type === 'decision' ? lights : s.outcomes ? `<div class="lf-sub">${sub}</div>${lights}` : `<div class="lf-sub">${sub}</div>`;
      panel.innerHTML = `<div class="lf-kicker">${kicker}</div><div class="lf-title">${title}</div>${body}${KYB ? '' : providerRow(s.type)}${nodeLabel ? `<div class="lf-node">On the canvas: <b>${nodeLabel}</b></div>` : ''}`;
    } else if (s.kind === 'workflow') {
      document.body.classList.add('lf-focus');
      flowIds.forEach(id => nodeEl(id)?.classList.add('lf-sweep'));
      timers.push(setTimeout(redraw, 60));
      panel.innerHTML = `<div class="lf-kicker">FrankieOne</div><div class="lf-title">Runs a workflow</div>
        <div class="lf-sub">A series of checks. Turn each one on or off, change the order, and choose the provider behind each step.</div>
        <div class="lf-node">Most customers run five or six, one for each customer segment.</div>`;
    } else if (s.kind === 'score') {
      document.body.classList.add('lf-focus');
      scored.forEach(x => nodeEl(x.id)?.classList.add('lf-sweep'));
      highlight([idOfType('risk')].filter(Boolean));
      timers.push(setTimeout(redraw, 60));
      const rows = scored.map(x => `<span>${CAPTIONS[x.t]?.[0] || x.t} · ${POINTS[x.t][1]}</span><b>+${POINTS[x.t][0]}</b>`).join('');
      panel.innerHTML = `<div class="lf-kicker">How the score adds up</div><div class="lf-title">Every check adds points</div>
        <div class="lf-tally">${rows}<span class="lf-total">Risk score</span><b class="lf-total" style="color:${band[3]}"><i class="lf-dot" style="background:${band[3]}"></i>${total} · ${band[1]}</b></div>
        <div class="lf-sub">The total sets the risk level, and the risk level decides the path.</div>`;
    } else if (s.kind === 'business') {
      document.body.classList.add('lf-focus');
      highlight([logId, idOfType('risk')].filter(Boolean));
      businessAt = Date.now();
      panel.innerHTML = `<div class="lf-kicker">And the business</div><div class="lf-title">Diane's risk rolls up to Booth Corporation</div>
        <div class="lf-sub">Booth's owners are all low risk. Diane, one of them, is now medium risk, so the business is medium risk too.</div>`;
    } else if (s.kind === 'context') {
      document.body.classList.add('lf-focus');
      scored.forEach(x => nodeEl(x.id)?.classList.add('lf-sweep'));
      highlight([logId, idOfType('risk')].filter(Boolean));
      timers.push(setTimeout(redraw, 60));
      const dot = c => `<i class="lf-dot" style="background:${c}"></i>`;
      panel.innerHTML = `<div class="lf-kicker">Custom risk attributes change the risk</div><div class="lf-title">Same customer, applying for a credit card</div>
        <div class="lf-tally"><span>${CONTEXT.plain}</span><b style="color:${band[3]}">${dot(band[3])}${total} · ${band[1]}</b>
        <span>${CONTEXT.why} · +${CONTEXT.points} from the start</span><b style="color:${bandCC[3]}">${dot(bandCC[3])}${totalCC} · ${bandCC[1]}</b></div>
        <div class="lf-sub">The product comes in with her details, so her risk starts higher before a single check runs.</div>`;
    } else if (s.kind === 'risk') {
      document.body.classList.add('lf-focus');
      highlight([idOfType('risk'), idOfType('branch'), ...stepIds.filter(id => typeOf(nodeEl(id)) === 'decision')].filter(Boolean));
      const dot = c => `<i class="lf-dot" style="background:${c}"></i>`;
      panel.innerHTML = `<div class="lf-kicker">The result</div><div class="lf-title">When the workflow completes, you get three things</div>
        <div class="lf-compare"><div class="h"></div><div class="h">${CONTEXT.plain}</div><div class="h">Credit card</div>
          <div class="l">Risk score</div><b>${total}</b><b>${totalCC}</b>
          <div class="l">Risk level</div><b>${dot(band[3])}${band[1]}</b><b>${dot(bandCC[3])}${bandCC[1]}</b>
          <div class="l">Outcome</div><b style="color:${band[3]}">${band[2]}</b><b style="color:${bandCC[3]}">${bandCC[2]}</b></div>
        <div class="lf-sub">Use our risk result as it is, combine it with your own risk model, or use only yours.</div>`;
    } else if (s.kind === 'audit') {
      document.body.classList.add('lf-focus');
      stepIds.forEach((id, k) => timers.push(setTimeout(() => nodeEl(id)?.classList.add('lf-sweep'), 160 * k)));
      panel.innerHTML = `<div class="lf-kicker">Every customer</div><div class="lf-title">Exactly these steps.<br>Every time.</div><div class="lf-sub">So you can always show an auditor why someone was onboarded.</div>${FUTURE || stops.some(x => x.kind === 'switch') ? '' : endCta()}`;
    } else if (s.kind === 'switch') {
      document.body.classList.add('lf-focus');
      highlight(SWITCHES.map(([t]) => idOfType(t)).filter(Boolean));
      timers.push(setTimeout(redraw, 60));
      const names = { incode: 'Incode', daon: 'Daon', dvs: 'DVS', experian: 'Experian', equifax: 'Equifax' };
      const rows = SWITCHES.filter(([t]) => idOfType(t)).map(([t, a, b]) => `<li><b>${t === 'idv' ? 'Face match' : 'Identity'}</b>: ${names[a]} → ${names[b]}</li>`).join('');
      panel.innerHTML = `<div class="lf-kicker">A new threat?</div><div class="lf-title">Switch providers in minutes</div>
        <div class="lf-sub">Change the provider behind any step, right here in the workflow.</div>
        <ul class="lf-swaps">${rows}</ul>
        <div class="lf-api"><b>✓ Your API call doesn't change</b><span>No code, no release, no development work.</span></div>
        ${FUTURE ? '' : endCta()}`;
    } else if (s.kind === 'whatif') {
      document.body.classList.add('lf-focus');
      highlight([idOfType('idv')].filter(Boolean));
      timers.push(setTimeout(drawBypass, 350));
      panel.innerHTML = `<div class="lf-kicker">What if…</div><div class="lf-title">Only risky customers did the face match and liveness check?</div>
        <div class="lf-rows"><div class="lf-row"><i class="ok">✓</i><span>More good customers get through</span></div><div class="lf-row"><i class="q">?</i><span>Would more fraud get through too?</span></div></div>
        <div class="lf-sub">Who would that change affect, and can you see it before you make it?</div>`;
    } else if (s.kind === 'handoff') {
      document.body.classList.add('lf-focus');
      const { first, last } = UBOS[0];
      panel.innerHTML = AFTER_KYC
        ? `<div class="lf-kicker">The people behind it</div><div class="lf-title">Every owner, the same checks</div>
          <div class="lf-sub">${first} ${last} is one of the people behind ${KYB_CONTEXT.attrs[0][1]}. She goes through the individual workflow you’ve just seen, and her risk rolls up to the business.</div>`
        : `<div class="lf-kicker">Next</div><div class="lf-title">Follow one of the owners</div>
          <div class="lf-sub">${first} ${last} is one of the people behind ${KYB_CONTEXT.attrs[0][1]}. Here’s the individual workflow she goes through.</div>
          <div class="lf-cta">Next: ${first}’s onboarding →</div>`;
    } else if (s.kind === 'bridge') {
      document.body.classList.remove('lf-focus');
      if (!s.noMeter) showMeter(s.q, !!s.sim);
      const idvNode = nodeEl(idOfType('idv'));
      if (idvNode && s.q === 2) idvNode.classList.add('lf-alert');
      if (idvNode && s.q === 3) idvNode.classList.add('lf-fixed');
      timers.push(setTimeout(redraw, 80));
      const Q = [
        ['Is my onboarding getting the balance right?', 'Easy for good customers, hard on fraud.'],
        ['Will I know when it stops working?', 'A new fraud pattern, or a drop in pass rates.'],
        ['Will I know the change will work, and can I make it quickly?', 'See who it affects before it goes live, with no project needed.'],
      ];
      const rows = Q.slice(0, s.q).map(([q, sub], k) =>
        `<div class="lf-row ${k + 1 < s.q ? 'lf-dim' : ((s.noMeter === undefined && s.q === 1) || s.sim ? '' : 'lf-new')}"><i class="n">${k + 1}</i><span>${q}<small>${sub}</small></span></div>`).join('');
      panel.innerHTML = `<div class="lf-kicker">Where FrankieOne is heading</div><div class="lf-title">Three questions</div>
        <div class="lf-rows">${rows}</div>
        ${s.q === 3 ? '<div class="lf-cta">Next: a customer who’s been through it →</div>' : ''}`;
    }
    timers.push(setTimeout(paintTraffic, 0));
    panel.insertAdjacentHTML('beforeend', bar());
    timers.push(setTimeout(() => { drawDataIn(); drawContext(); drawUbos(); drawBranches(); drawBusiness(); labelDataIn(); }, 0));
    timers.push(setTimeout(redraw, 380)); // again once the highlighted step has finished growing
  };

  // Zoom to fit the real steps only (skips the empty start/finish space), and keep the
  // canvas's own zoom state in step so trackpad zooming carries on from here.
  const fitTo = () => {
    const rf = $('.react-flow'), vpEl = $('.react-flow__viewport'), zEl = $('.react-flow__renderer');
    if (!rf || !vpEl) return;
    const R = rf.getBoundingClientRect();
    // Measure where the steps actually appear (including our own moves and scaling),
    // converted back into canvas units using the current zoom.
    // Use the live (possibly mid-animation) position, so a re-fit during an animation still measures correctly.
    const mtx = new DOMMatrixReadOnly(getComputedStyle(vpEl).transform === 'none' ? undefined : getComputedStyle(vpEl).transform);
    const [tx, ty, k0] = [mtx.e, mtx.f, mtx.a || 1];
    const boxes = $$('.react-flow__node-taskNode, .react-flow__node-branchNode').map(n => {
      const r = (n.querySelector('.task-node-container') || n).getBoundingClientRect();
      return r.width ? { x: (r.left - R.left - tx) / k0, y: (r.top - R.top - ty) / k0, w: r.width / k0, h: r.height / k0 } : null;
    }).filter(Boolean);
    if (!boxes.length || !R.width) return;
    // KYB: keep room on the right of the workflow for the people cards.
    const ub = KYB && idOfType('ubos') && nodeEl(idOfType('ubos'));
    if (ub) {
      const r = (ub.querySelector('.task-node-container') || ub).getBoundingClientRect();
      const b = { x: (r.left - R.left - tx) / k0, y: (r.top - R.top - ty) / k0, w: r.width / k0, h: r.height / k0 };
      boxes.push({ x: b.x + b.w * 1.12, y: b.y, w: b.w * 1.05, h: b.h });
    }
    const pad = 40;
    const minx = Math.min(...boxes.map(b => b.x)) - pad, maxx = Math.max(...boxes.map(b => b.x + b.w)) + pad;
    const miny = Math.min(...boxes.map(b => b.y)) - pad, maxy = Math.max(...boxes.map(b => b.y + b.h)) + pad;
    const bw = maxx - minx, bh = maxy - miny;
    const FILL = 0.8; // how much of the canvas the workflow fills (lower = more zoomed out)
    const below = 0;
    const top = meterReserve(R), H = R.height - top - below;
    const k = Math.min(R.width * FILL / bw, H * FILL / bh, 1.4);
    const x = R.width / 2 - (minx + bw / 2) * k, y = top + H / 2 - (miny + bh / 2) * k;
    vpEl.style.transition = 'transform .5s ease';
    setTimeout(() => { vpEl.style.transition = ''; }, 550);
    vpEl.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    fitView = { x, y, k };
    if (zEl && zEl.__zoom) { const t = Object.create(Object.getPrototypeOf(zEl.__zoom)); t.k = k; t.x = x; t.y = y; zEl.__zoom = t; }
  };
  const fit = () => setTimeout(() => { fitTo(); setTimeout(redraw, 600); }, 380);
  let fitView = null; // where our last fit put the canvas
  let cardOn = true;
  const setCard = on => {
    cardOn = on;
    document.documentElement.style.setProperty('--lf-canvas', on ? '58vw' : '100vw');
    panel.classList.toggle('lf-gone', !on);
    fit();
  };

  const onKey = e => {
    if (/input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable) return;
    const k = e.key;
    // Inside the on-rails shell: past the last stop (or before the first), let the shell move on.
    let shell = null;
    try { shell = window.top.__lfShell; } catch (err) { /* not framed */ }
    // The shell keeps the next intro ready in a frame underneath. A key that lands there belongs to the one on screen.
    if (e.isTrusted && shell && shell.active && shell.active() !== window) { e.preventDefault(); e.stopPropagation(); shell.forward(k); return; }
    if (shell && i >= hi && (k === 'ArrowRight' || k === ' ' || k === 'PageDown')) return;
    if (shell && i <= lo && (k === 'ArrowLeft' || k === 'PageUp')) return;
    if (k === 'ArrowRight' || k === ' ' || k === 'PageDown') { i = Math.min(i + 1, hi); render(); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { i = Math.max(i - 1, lo); render(); }
    else if (k === 'o' || k === 'O') { i = -1; render(); fit(); }
    else if (k === 'p' || k === 'P') { setCard(!cardOn); }
    else if (k === 'Escape') { exit(); }
    else return;
    e.preventDefault(); e.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);

  // Keep our fit. Workflow Builder sometimes runs its own zoom animation late (for example when this intro was set up
  // in the shell's hidden frame), which would leave the canvas zoomed in on the lower steps. If the canvas moves
  // while nobody has scrolled, dragged or clicked, put our fit back. Trackpad zooming still works.
  let userMoved = 0, fixT = 0;
  ['wheel', 'pointerdown', 'touchstart', 'gesturestart'].forEach(ev => window.addEventListener(ev, () => { userMoved = Date.now(); }, { capture: true, passive: true }));
  const viewNow = el => {
    const m = (el.style.transform || '').match(/translate\(([-\d.e]+)px,\s*([-\d.e]+)px\)\s*scale\(([-\d.e]+)\)/);
    return m ? { x: +m[1], y: +m[2], k: +m[3] } : null;
  };
  const guardFit = () => {
    const now = vp && viewNow(vp);
    if (!fitView || !now || Date.now() - userMoved < 1500) return;
    const off = Math.abs(now.x - fitView.x) > 2 || Math.abs(now.y - fitView.y) > 2 || Math.abs(now.k - fitView.k) > 0.005;
    if (!off) return;
    clearTimeout(fixT);
    fixT = setTimeout(() => { // once the other animation has stopped
      const later = viewNow(vp);
      if (later && Date.now() - userMoved >= 1500 && (Math.abs(later.x - fitView.x) > 2 || Math.abs(later.y - fitView.y) > 2 || Math.abs(later.k - fitView.k) > 0.005)) { fitTo(); setTimeout(redraw, 600); }
    }, 300);
  };

  // Redraw the bypass arrow if the canvas moves (zoom, pan, resize).
  const vp = $('.react-flow__viewport');
  const mo = new MutationObserver(() => { redraw(); guardFit(); });
  if (vp) mo.observe(vp, { attributes: true, attributeFilter: ['style'] });

  const exit = () => {
    window.removeEventListener('keydown', onKey, true);
    mo.disconnect();
    clearFx();
    document.body.classList.remove('lf-on', 'lf-focus');
    document.documentElement.style.removeProperty('--lf-canvas');
    hideMeter();
    $$('.react-flow__node.lf-alert, .react-flow__node.lf-fixed').forEach(n => n.classList.remove('lf-alert', 'lf-fixed'));
    panel.remove(); overlay.remove(); css.remove();
    if (dataInOrig !== null) { const sub = nodeEl(logId)?.querySelector('.task-node-subtitle'); if (sub) sub.textContent = dataInOrig; nodeEl(logId)?.classList.remove('lf-sub-on'); }
    if (banner) banner.classList.remove('lf-hide');
    delete window.__lfPresenter;
    setTimeout(() => $('.react-flow__controls-fitview')?.click(), 380);
  };
  // segment('future'): the shell's kyc-future stop, the three questions only. segment('main'): the walkthrough.
  const segment = name => {
    if (!SPLIT || firstBridge < 0) return;
    if (name === 'future') { lo = firstBridge; hi = stops.length - 1; if (i < lo) { i = lo; render(); } }
    else { lo = -1; hi = firstBridge - 1; if (i > hi) { i = hi; render(); } }
  };
  window.__lfPresenter = { exit, refit: () => fit(), segment }; // refit: the shell calls it after preparing this intro out of sight

  // Use the vertical layout: it fits the half-screen canvas far better.
  const xy = id => {
    const m = (nodeEl(id)?.style.transform || '').match(/translate\(([-\d.]+)px, ([-\d.]+)px/);
    return m ? [+m[1], +m[2]] : [0, 0];
  };
  const [sx, sy] = xy('$_start'), [fx, fy] = xy('$_finish');
  if (Math.abs(fx - sx) > Math.abs(fy - sy)) { $$('button').find(b => /Switch view/.test(b.innerText))?.click(); await wait(500); }

  // Move "Data in via API" to the left of the first check, level with it, and hide the
  // start bubble and the original connectors so the arrow reads "data → workflow".
  if (logId && flowIds[0]) {
    const [lx, ly] = xy(logId), [fx0, fy0] = xy(flowIds[0]);
    const w = nodeEl(logId).offsetWidth;
    const dx = (fx0 - w - 200) - lx, dy = fy0 - ly;
    const sel = `.react-flow__node[data-id="${CSS.escape(logId)}"]`;
    const esc = v => v.replace(/"/g, '\\"');
    css.textContent += `
    body.lf-on ${sel} .task-node-wrapper{transform:translate(${dx}px,${dy}px) scale(1.22)!important}
    body.lf-on ${sel}.lf-cur .task-node-wrapper{transform:translate(${dx}px,${dy}px) scale(1.34)!important}
    body.lf-on .react-flow__node[data-id="$_start"]{opacity:0!important;pointer-events:none!important}
    body.lf-on .react-flow__edge[data-id*="${esc(logId)}"],body.lf-on .react-flow__edge[data-id^="$_start"]{display:none!important}
    body.lf-on .react-flow__node-addNode[data-id*="${esc(logId)}"],body.lf-on .react-flow__node-addNode[data-id*="$_start"]{display:none!important}`;
  }

  if (branchesOk()) {
    const ids = OUTCOMES.map(([k]) => outcomeId(k));
    const q = v => v.replace(/"/g, '\\"');
    const bId = idOfType('branch');
    // Centred on the branch: Medium straight under it, Low and High an equal step either side.
    const bCentre = xy(bId)[0] + nodeEl(bId).offsetWidth / 2;
    const widths = ids.map(id => nodeEl(id).offsetWidth), step = Math.max(...widths) + 40;
    const oy = Math.min(...ids.map(id => xy(id)[1]));
    const slots = ids.map((id, n) => [bCentre + (n - 1) * step - widths[n] / 2, oy]);
    css.textContent += ids.map((id, n) => `
    body.lf-on .react-flow__node[data-id="${q(id)}"]{transform:translate(${slots[n][0]}px,${slots[n][1]}px)!important}`).join('') + `
    body.lf-on .react-flow__edge[data-id^="${q(bId)}->"],body.lf-on .react-flow__edge[data-id*="step_decision"],body.lf-on .react-flow__edge[data-id*="join-add-${q(bId)}"]{display:none!important}
    body.lf-on .react-flow__edgelabel-renderer{display:none!important}
    body.lf-on .react-flow__node[data-id="$_finish"]{opacity:0!important}`;
  }

  render();
  setTimeout(fit, 400);
})();
