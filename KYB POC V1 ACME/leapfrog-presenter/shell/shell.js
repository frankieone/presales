/* Leapfrog demo on rails. LOCAL ONLY: never commit (the presales repo is public).
   One bookmark runs the whole demo in the UAT portal (Ask FrankieOne). It loads the portal inside a full-screen
   frame, so moving between pages never drops it, and walks the salesperson through the story with → / ←.
   - Intro: opens the workflow in Workflow Builder and runs the presenter (captions, scores, finale).
   - Level 1, 2, 3: opens the right page for each stop, rings the button to press, and keeps the demo-pass fixes on.
   Keys: → / PageDown next, ← / PageUp back, N speaker notes, H hide the bar, P hide or show the side panel (or its ×). Click the bookmark again to exit.
   Built by build.js, which pulls in ../demo-pass/fixes.js and ../presenter.js. */
(() => {
  const KEY = '__lfShell';
  if (window.top[KEY]) { window.top[KEY].off(); return; }
  if (window !== window.top) return;

  /* @include fixes.js */

  // The workflow presenter, compiled in (the portal's CSP blocks eval). It runs against the frame's page:
  // these locals stand in for the browser globals it uses.
  const runPresenter = win => {
    const window = win, document = win.document;
    const getComputedStyle = win.getComputedStyle.bind(win), requestAnimationFrame = win.requestAnimationFrame.bind(win);
    const alert = win.alert.bind(win), CSS = win.CSS, Event = win.Event, MouseEvent = win.MouseEvent, KeyboardEvent = win.KeyboardEvent;
    const MutationObserver = win.MutationObserver, HTMLInputElement = win.HTMLInputElement, DOMMatrixReadOnly = win.DOMMatrixReadOnly;
    /* @include presenter.js */
  };

  // ---- The story ----
  // Diane's entity ID changes every time the demo is reset (she's re-seeded), so the shell reads it off the
  // Entities list: the newest row named exactly DIANE NICHOLSON.
  let dianeId = '';
  const DIANE = () => `/entities/individual/${dianeId}/workflow-events`;
  const DIANE_AUDIT = () => `/entities/individual/${dianeId}/audit-report`;
  // The business created live at "Onboard a business": Booth Corporation (Diane is one of its owners). Its ID is read
  // off the page you're on after creating it (or, failing that, the newest BOOTH CORPORATION PTY LTD on the Entities
  // list, which is also what the roll-up stops use when the live part is left out).
  let boothId = '';
  const BOOTH = page => () => `/entities/organization/${boothId}/${page}`;
  // On a business's overview: the Run workflow button on a workflow's card, or (once it has run) Run a new workflow.
  const runOnCard = name => doc => {
    const label = [...doc.querySelectorAll('main *')].find(e => e.children.length === 0 && e.textContent.trim() === name);
    let n = label;
    for (let k = 0; k < 6 && n && !n.querySelector?.('button'); k++) n = n.parentElement;
    const b = n && [...n.querySelectorAll('button')].find(x => x.innerText.trim() === 'Run workflow');
    return b || [...doc.querySelectorAll('main button')].find(x => x.innerText.trim() === 'Run a new workflow');
  };
  // The business's risk chip at the top of its profile ("Low risk", "Unacceptable risk"…).
  const riskChip = doc => [...doc.querySelectorAll('main span, main div, main p')].find(e => e.children.length === 0 && /^(Low|Medium|High|Unacceptable) risk$/.test(e.textContent.trim()));
  // An entity page is ready once its data is in (the header shows "Entity ID -" until then).
  const entityReady = doc => { const m = doc.querySelector('main'); return m && !/Entity ID -/.test(m.innerText) && /Entity ID \S/.test(m.innerText); };
  const KYB_WORKFLOW = 'DEMO-AUS-KYB-Simple';
  const INTRO_WORKFLOW = 'DEMO-AUS-Onboarding-Simple';
  const Q = s => doc => doc.querySelector(s);
  const LEAF = text => doc => [...doc.querySelectorAll('body *')].find(e => e.children.length === 0 && e.textContent.trim() === text);
  const T = (text, sel = 'button,a,[role="tab"],[role="radio"]') => doc =>
    [...doc.querySelectorAll(sel)].find(e => e.innerText.trim() === text);

  // id: fixed name the configure page uses (don't change it, or bookmarks that list it will skip the stop).
  // ch: chapter label. title: what the audience sees. path: page to open. click: press this on arrival.
  // ring: point at this for the salesperson to press. note: speaker note (N). intro: run the presenter on this workflow.
  const ALL_STOPS = [
    { id: 'kyc-intro', ch: 'Intro', title: 'How FrankieOne works', intro: INTRO_WORKFLOW,
      note: 'Opening script. → steps through the workflow. After the last slide, → moves on.' },
    { id: 'kyb-intro', ch: 'Intro', title: 'Onboarding a business', intro: KYB_WORKFLOW,
      note: 'KYB: the business, its owners, and the decision. Each owner goes through the individual workflow you\'ve just shown. After the last slide, → moves on.' },
    // The three questions ("Where FrankieOne is heading") run on the individual workflow, after the KYB intro: the shell
    // brings the KYC presenter back and starts it at its first question.
    { id: 'kyc-future', ch: 'Intro', title: 'Where FrankieOne is heading', intro: INTRO_WORKFLOW, segment: 'future',
      note: 'Back on the individual workflow: balance, alerts, and simulating a fix. After the last one, → moves on.' },

    // KYB in the portal: three ways a business comes in, then Booth Corporation onboarded live, its owners found.
    { id: 'kyb-ways', ch: 'KYB in the portal', title: 'Three ways to bring a business in', path: '/app/entities', overlay: 'kybWays',
      note: 'Your systems through the API, your team in the portal, or the business itself through a KYB onboarding form. → and we\'ll do the portal one now.' },
    { id: 'kyb-form', ch: 'KYB in the portal', title: 'The KYB onboarding form', path: '/experimental/forms', reload: true,
      ring: LEAF('Organisation KYB'),
      note: 'Form Builder: open Organisation KYB to walk through what the business fills in. It\'s a prototype (nothing saves), so present it as where forms are heading.' },
    { id: 'kyb-create', ch: 'KYB in the portal', title: 'Onboard a business', path: '/entities/organization/new', newBooth: true,
      ring: Q('input[placeholder="Search organisation name or registration number"]'),
      note: 'Search "Booth Corporation", pick ABN 89060748156, then Create this entity. → once you\'re on its page.' },
    { id: 'kyb-owners', ch: 'KYB in the portal', title: 'Find the owners', path: BOOTH('overview'), booth: true,
      ring: runOnCard('GLB-Organization-Ownership'),
      note: 'Run GLB-Organization-Ownership, then Confirm. It reads the company\'s ownership from ASIC (about a minute). Then →.' },
    { id: 'kyb-trust', ch: 'KYB in the portal', title: 'Read the trust deed', path: BOOTH('trust-analyser'), booth: true, reload: true,
      ring: T('Upload trust deed'),
      note: 'Upload trust deed → Desktop/demo-trusts/smsf-summers-family.pdf. The Trust Analyser reads the deed and identifies the trust parties. Then →.' },
    { id: 'kyb-relationships', ch: 'KYB in the portal', title: 'Who\'s behind it', path: BOOTH('relationship'), booth: true, reload: true,
      note: 'Found for you: Diane and Jane own 50% each; Sarah is an officeholder. Each one is a person we check. Let\'s follow Diane.' },

    { id: 'customers', ch: 'Level 1 · Onboarding', title: 'Your customers', path: '/app/entities',
      note: 'Every person and business you\'ve sent us. Let\'s follow one: Diane.' },
    { id: 'meet-diane', ch: 'Level 1 · Onboarding', title: 'Meet Diane', path: DIANE, diane: true,
      note: 'Her profile: details, every workflow she\'s been through, and the result of each.' },
    { id: 'send-link', ch: 'Level 1 · Onboarding', title: 'Send Diane a link', path: DIANE, diane: true,
      ring: Q('[data-qa="individual-send-verification-link-IndividualSendVerificationLink-send-btn"]'),
      note: 'Press the send icon and text the ID + liveness link to your own phone.' },
    { id: 'on-phone', ch: 'Level 1 · Onboarding', title: 'On Diane\'s phone', path: DIANE, diane: true,
      note: 'Show your phone: photo of the licence, then the live selfie (liveness). → when it\'s done.' },
    { id: 'result', ch: 'Level 1 · Onboarding', title: 'The result', path: DIANE, diane: true, reload: true,
      click: Q('[data-qa="workflow-tab-GLB-Advanced1V-OnePlus"]'),
      note: 'Her onboarding run: document check, face match and liveness passed, identity matched. But AML found possible matches, so she\'s on Review.' },
    { id: 'kyb-rerun-1', ch: 'Level 1 · Onboarding', title: 'Re-check the business', path: BOOTH('overview'), booth: true, reload: true,
      ring: T('Run a new workflow'),
      note: 'Run a new workflow → GLB-Organization-Ownership → Confirm. It reads its owners\' latest risk. → when it\'s done (about a minute).' },
    { id: 'kyb-risk-1', ch: 'Level 1 · Onboarding', title: 'The business takes on Diane\'s risk', path: BOOTH('overview'), booth: true, reload: true,
      ring: riskChip,
      note: 'Booth\'s risk has gone up: one of its owners is now high risk. Resolving Diane is how it comes back down.' },

    // Level 2 works on the same onboarding run: the AML matches it found, resolved for real, and the risk recalculated.
    { id: 'risk-before', ch: 'Level 2 · Compliance', title: 'Risk before review', path: DIANE, diane: true,
      click: Q('[data-qa="workflow-tab-GLB-Advanced1V-OnePlus"]'),
      ring: Q('[data-qa="workflow-events-key-applicant-workflow-risk-score-cta"]'),
      note: 'Risk is at the top of the scale (about 118; the portal labels it with its highest level). Open Risk score: sanctions and PEP matches drive almost all of it. Close it, then →.' },
    { id: 'review-matches', ch: 'Level 2 · Compliance', title: 'Review the matches', path: DIANE, diane: true,
      click: Q('[data-qa="workflow-tab-GLB-Advanced1V-OnePlus"]'), ring: T('Update alert'),
      note: 'Open a match: different person (US, different date of birth). Tick them, Update alert → False positive, with a comment.' },
    { id: 'risk-after', ch: 'Level 2 · Compliance', title: 'Risk recalculated', path: DIANE, diane: true, reload: true,
      click: Q('[data-qa="workflow-tab-GLB-Advanced1V-OnePlus"]'),
      ring: Q('[data-qa="workflow-events-key-applicant-workflow-risk-score-cta"]'),
      note: 'Recalculated straight away: Passed, Low risk (about 16, down from 118). Open Risk score again to compare.' },
    { id: 'kyb-rerun-2', ch: 'Level 2 · Compliance', title: 'Re-check the business', path: BOOTH('overview'), booth: true, reload: true,
      ring: T('Run a new workflow'),
      note: 'Diane is low risk now. Run a new workflow → GLB-Organization-Ownership → Confirm. → when it\'s done.' },
    { id: 'kyb-risk-2', ch: 'Level 2 · Compliance', title: 'The business recalculates', path: BOOTH('overview'), booth: true, reload: true,
      ring: riskChip,
      note: 'Booth is back down: its owners\' risk rolled up again. Show Relationships for Diane\'s new risk level.' },
    { id: 'audit', ch: 'Level 2 · Compliance', title: 'The audit trail', path: DIANE_AUDIT, diane: true,
      note: 'Every check, every decision, every override: who, what and when.' },
    { id: 'risk-policy', ch: 'Level 2 · Compliance', title: 'Your risk policy', path: '/entities/individual/risk',
      ring: T('Edit risk'),
      note: 'Your rules: how much each risk factor counts, and what fails a customer outright. Show, don\'t publish.' },

    { id: 'trend', ch: 'Level 3 · Improve', title: 'Spot the trend', path: '/app/dashboard',
      note: 'You asked at the start: is onboarding getting the balance right, and would you know if it stopped working? Talk to the pass rate this week against last, then scroll to Why are my customers failing? and open AI Highlights.',
      side: { a: 'Yes, and in one place: pass, review and fail rates for every customer, week by week.', meter: [50, 'Balanced?', '#64748b'], q: 1,
        kicker: 'Back to the first question',
        title: 'How is onboarding performing?',
        body: 'Every check and every decision lands in one place. So you can see whether onboarding is easy for good customers and hard on fraud, across all of them, not just one.',
        points: ['Pass rate, straight through and with manual review', 'How it\'s moving, week to week', 'Why customers are failing', 'AI Highlights: what\'s changed, in plain words'] } },
    { id: 'iran-trend', ch: 'Level 3 · Improve', title: 'A new risk pattern', path: '/app/dashboard', overlay: 'iranTrend',
      note: 'Illustrative card, labelled as such. Don\'t name a country. → then change the risk policy.',
      side: { a: 'Yes: a new fraud pattern shows up in the data within days, not at the next audit.', meter: [82, 'Too open: risky applicants getting through', '#dc2626'], q: 2,
        kicker: 'You would know',
        title: 'A new risk pattern',
        body: 'Applicants from sanctioned countries, mostly on driver\'s licences, up from 3 to 23 in four weeks. The risk policy scores them higher, but doesn\'t stop them outright.',
        points: ['From the checks you already run: nothing extra to set up', 'Acted on today, not next quarter'] } },
    { id: 'iran-policy', ch: 'Level 3 · Improve', title: 'Stop onboarding from sanctioned countries', path: '/entities/individual/risk',
      reload: true, fake: ['sanction', 'before'],
      click: d => [...d.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === 'Geographic Risk'),
      ring: d => [...d.querySelectorAll('button')].find(b => b.textContent.trim() === 'View risk per country'),
      note: 'Click View risk per country (ringed): sanctioned countries show 51, same as other high-risk countries. Then press the panel button: they count up to 100 · Unacceptable. On screen only; the policy isn\'t edited.',
      side: { a: 'Yes, quickly: you change the policy yourself. No ticket, no release, no project.', meter: [50, 'Balanced', '#16a34a'], q: 3,
        kicker: 'Act on it',
        title: 'Change the risk policy',
        body: 'Today sanctioned countries score 51, the same as other high-risk countries: those applicants go to review. Raise them to 100 and they fail outright, from the moment it\'s published. No ticket, no release.',
        points: ['Geographic risk, by country', 'Address, birth country and document country'],
        button: { label: '⛔ Raise sanctioned countries to 100', done: '✓ Sanctioned countries now fail', fake: 'sanction' } } },
    // Lift the pass rate by switching the identity data source. Each stop has a side panel (what to say, what to show)
    // with the portal beside it. Analytics and the provider switch are real; the before-and-after is illustrative
    // (SOURCE below), because Simulate's runs are canned and don't measure a change.
    { id: 'src-trend', ch: 'Level 3 · Improve', title: 'Why customers are failing', path: '/app/dashboard', overlay: 'failReasons',
      note: 'The card is from the FrankieOne API, dated on the card (refresh: node shell/fail-reasons.mjs, then node build.js). Analytics is behind it.',
      side: { a: 'Yes: a drop in pass rates shows up, with the reason behind it.', meter: [18, 'Too strict: good customers failing', '#d97706'], q: 2,
        kicker: 'You would know',
        title: 'Why are customers failing?',
        body: 'The pass rate has dropped, and the biggest reason is KYC, NOT_FOUND: the customer couldn\'t be found in the data source. Usually that means the source can\'t check the ID they gave.',
        points: ['Pass rate: this week against last', 'Top failure reason: KYC, NOT_FOUND'] } },
    { id: 'src-switch', ch: 'Level 3 · Improve', title: 'Switch the data source', path: '/experimental/workflows', reload: true, editor: true,
      click: LEAF('DEMO-AUS-Onboarding-Simple'), ring: Q('.react-flow__node[data-id^="step_kyc"]'),
      fake: ['equifax', 'before'],
      note: 'The pill under Identity check shows Experian. Press Switch to Equifax in the panel: it flicks to Equifax. On screen only; in the product it\'s the Provider Name dropdown. Don\'t save.',
      side: { a: 'Quickly: one change on one step. Your systems send the same API call.', meter: [18, 'Too strict', '#d97706'], q: 3,
        kicker: 'Fix it in the workflow',
        title: 'Switch the data source',
        body: 'Swap Experian for Equifax on the identity check, a source that covers more of your customers\' IDs. One change on the step; your systems keep sending exactly the same API call.',
        points: ['No code, no release', 'Every other step stays as it is'],
        button: { label: '⇄ Switch to Equifax', done: '✓ Switched to Equifax', fake: 'equifax' } } },
    { id: 'src-simulate', ch: 'Level 3 · Improve', title: 'Simulate the change', ring: T('Simulate'), fake: ['equifax', 'after'],
      note: 'Click Simulate (ringed) → Simulate run. Press again: review, then fail. These are sample runs: call them test customers.',
      side: { a: "You'll know it works: test customers run through it before any real applicant does.", meter: [18, 'Too strict', '#d97706'], q: 3,
        kicker: 'Test it first',
        title: 'Simulate before it goes live',
        body: 'Run test customers through the draft and watch the path each one takes, before anything reaches a real applicant.',
        points: ['Pass, review and fail, side by side', 'Nothing goes live until you publish'] } },
    { id: 'src-result', ch: 'Level 3 · Improve', title: 'Before and after', fake: ['equifax', 'after'],
      note: 'Illustrative changes, labelled. Close: publish it, same API, no code.',
      side: { a: 'Yes, to both: you saw who it affects before it went live, and it took minutes, not a project.', meter: [50, 'Balanced', '#16a34a'], q: 3,
        kicker: 'Simulated · illustrative',
        title: 'Same customers, Equifax instead of Experian',
        body: 'The not-found failures mostly disappear. More customers pass straight through, and your team reviews fewer. Then you publish it.',
        result: true } },
    // Talk to the AI: Orchestrate workflow builds a business onboarding workflow from a conversation. Its replies are
    // scripted in the prototype: the opening line below matches its "Set us up for business onboarding" scenario, and
    // each later stop is one of its suggestion chips (labels exactly as it shows them).
    { id: 'orch-open', ch: 'Level 3 · Improve', title: 'Talk to the AI', path: '/experimental/workflows', reload: true,
      ring: T('Orchestrate workflow'),
      note: 'Click Orchestrate workflow (ringed).',
      side: { a: 'Quickly: describe what you need and the workflow is drafted for you.', q: 3,
        kicker: 'Build it by asking',
        title: 'Talk to the AI',
        body: 'You don\'t have to build workflows step by step. Describe what you need, the way you\'d brief a colleague, and FrankieOne designs the workflow with you.',
        points: ['It reads your account, data sources and obligations', 'It drafts; you decide what goes live'] } },
    { id: 'orch-ask', ch: 'Level 3 · Improve', title: 'Ask for what you need',
      note: 'Press Ask in the panel: it types the line into Describe it in one sentence and sends it. Don\'t press Save draft or Publish.',
      side: { q: 3,
        kicker: 'Build it by asking',
        title: 'Ask for what you need',
        body: 'One sentence is enough to start. It checks what\'s already set up, then begins a draft. Nothing is published.',
        copy: 'We onboard Australian businesses into business banking. Set us up.',
        button: { label: '▶ Ask', done: '✓ Asked', ask: true } } },
    { id: 'orch-questions', ch: 'Level 3 · Improve', title: 'It asks what changes the design',
      note: 'Answer one at a time (1 of 3): Trusts → Both, Volume → Mostly companies, Trust frequency → Regularly (each tagged Recommended). Then Build it.',
      side: { q: 3,
        kicker: 'Build it by asking',
        title: 'It only asks what matters',
        body: 'Three questions change the design, so it asks those and picks everything else itself. Any of it can be changed on the canvas.',
        points: ['Do you accept trusts and super funds?', 'What does your business volume look like?', 'How often do trusts come through?'] } },
    { id: 'orch-build', ch: 'Level 3 · Improve', title: 'It builds the workflow',
      note: 'Watch the canvas draw. Point at the ownership step.',
      side: { q: 3,
        kicker: 'Build it by asking',
        title: 'It builds the workflow',
        body: 'One ownership step works out its own depth: a sole trader, a simple company, or a layered company with the beneficial owners resolved.',
        points: ['The register tells you who holds the shares', 'It doesn\'t always tell you who owns the company'] } },
    { id: 'orch-hard', ch: 'Level 3 · Improve', title: 'The hard cases',
      note: 'Click the chips: What happens when it doesn\'t resolve? then Show me the non-beneficial route.',
      side: { q: 3,
        kicker: 'Build it by asking',
        title: 'The hard cases',
        body: 'About a quarter of companies don\'t come back clean, and they don\'t all fail the same way. So it adds a route for each reason, and a trust path that reads the deed.',
        points: ['A route for each reason, not one dead end', 'Trusts and nominee holdings go to the deed'] } },
    { id: 'orch-monitor', ch: 'Level 3 · Improve', title: 'Monitoring and the plan',
      note: 'Click Set up monitoring; optionally What does it take to actually run this? (the plan). Stick to the chips: its answers are prepared for this scenario.',
      side: { a: "A new workflow in one conversation, and nothing goes live until you've tested it.", q: 3,
        kicker: 'Build it by asking',
        title: 'Monitored from day one',
        body: 'Monitoring is the last step of onboarding, so every business is watched from go-live. Then it writes the implementation plan. It stays a draft until you test it and publish.',
        points: ['Changes of control re-run the ownership check', 'A plan, with the decisions written down'] } },
  ];

  // A track from configure.html is baked into the bookmark as window.__lfShellTrack = { name, stops: [ids] }.
  // Only those stops run, in the track's order (set on the configure page). No track (the plain install.html
  // bookmark): every stop, in the order above.
  const TRACK = window.__lfShellTrack;
  const byId = Object.fromEntries(ALL_STOPS.map(s => [s.id, s]));
  const picked = TRACK && Array.isArray(TRACK.stops) ? TRACK.stops.map(id => byId[id]).filter(Boolean) : [];
  const STOPS = picked.length ? picked : ALL_STOPS;

  // ---- Frame ----
  // Two frames, stacked. The KYB intro runs in its own frame, and while it's on screen the main frame quietly
  // opens the individual workflow and sets up its presenter underneath, so the switch between intros is instant.
  const makeFrame = src => {
    const f = document.createElement('iframe');
    // The entity app breaks out of frames; a sandbox without allow-top-navigation keeps it inside.
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads');
    if (src) f.src = src;
    f.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:2147483640;background:#fff';
    document.body.appendChild(f);
    f.addEventListener('load', () => { if (f === frame) hook(); });
    return f;
  };
  document.documentElement.style.overflow = 'hidden';
  let frame = null, kybFrame = null;
  const mainFrame = frame = makeFrame(location.href);
  const fdoc = (f = frame) => { try { return f.contentDocument; } catch (e) { return null; } };
  const fwin = (f = frame) => f.contentWindow;
  // Bring a frame to the front and give it the keyboard.
  const show = f => {
    frame = f;
    [mainFrame, kybFrame].forEach(x => { if (x) x.style.zIndex = x === f ? '2147483641' : '2147483639'; });
    try { fwin().focus(); } catch (e) { /* ignore */ }
    hook();
  };

  // ---- Bar, notes and ring ----
  const css = document.createElement('style');
  css.textContent = `
    #lf-bar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483646;display:flex;align-items:center;gap:14px;
      background:rgba(15,23,42,.92);color:#fff;border-radius:999px;padding:9px 10px 9px 20px;font:500 14px/1.2 system-ui,-apple-system,sans-serif;
      box-shadow:0 10px 30px rgba(15,23,42,.35);transition:opacity .3s ease,transform .3s ease;max-width:92vw}
    #lf-bar.off{opacity:0;pointer-events:none;transform:translate(-50%,10px)}
    #lf-bar .ch{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#93c5fd;white-space:nowrap}
    #lf-bar .ti{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #lf-bar .ct{font-size:12px;color:#94a3b8;white-space:nowrap}
    #lf-bar button{all:unset;cursor:pointer;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.12);font-size:15px}
    #lf-bar button:hover{background:rgba(255,255,255,.25)}
    #lf-note{position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:2147483646;max-width:min(640px,90vw);
      background:#fff7ed;color:#7c2d12;border:1px solid #fdba74;border-radius:12px;padding:10px 14px;font:14px/1.4 system-ui,sans-serif;
      box-shadow:0 8px 24px rgba(15,23,42,.18)}
    #lf-note.off{display:none}
    #lf-ring{position:fixed;z-index:2147483645;pointer-events:none;border-radius:12px;border:3px solid #f97316;
      box-shadow:0 0 0 4px rgba(249,115,22,.25);animation:lf-ring 1.4s ease-in-out infinite;display:none}
    @keyframes lf-ring{0%,100%{box-shadow:0 0 0 4px rgba(249,115,22,.25)}50%{box-shadow:0 0 0 14px rgba(249,115,22,0)}}
    #lf-wait{position:fixed;inset:0;z-index:2147483644;background:#f8fafc;display:none;opacity:0;transition:opacity .28s ease}
    #lf-wait.on{opacity:1}
    #lf-wait.on::after{content:'';position:absolute;left:50%;top:50%;width:28px;height:28px;margin:-14px;border-radius:50%;
      border:3px solid rgba(100,116,139,.25);border-top-color:#64748b;animation:lf-spin .9s linear infinite;opacity:0;animation-delay:.6s;
      animation-fill-mode:forwards}
    @keyframes lf-spin{0%{opacity:1;transform:rotate(0)}100%{opacity:1;transform:rotate(360deg)}}
    #lf-ins{position:fixed;inset:0;z-index:2147483643;display:none;align-items:center;justify-content:center;background:rgba(15,23,42,.28)}
    #lf-ins .card{width:min(760px,88vw);background:#fff;border-radius:18px;box-shadow:0 24px 60px rgba(15,23,42,.3);padding:26px 30px;
      font:14px/1.4 system-ui,-apple-system,sans-serif;color:#0f172a}
    #lf-ins .qq{display:flex;gap:10px;align-items:center;font:600 14px/1.3 system-ui,-apple-system,sans-serif;color:#1e3a8a;background:#eff6ff;border-radius:999px;padding:6px 14px 6px 6px;margin:0 0 12px;width:max-content;max-width:100%}
    #lf-ins .qq i{font-style:normal;flex:none;width:24px;height:24px;border-radius:50%;background:#2f5bea;color:#fff;display:grid;place-items:center;font-size:12px;font-weight:700}
    #lf-ins .tag{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#64748b;background:#f1f5f9;border-radius:6px;padding:3px 8px}
    #lf-ins h3{font-size:22px;margin:10px 0 2px}
    #lf-ins .sub{color:#64748b;margin:0 0 18px}
    #lf-ins .grid{display:grid;grid-template-columns:1.6fr 1fr;gap:28px;align-items:end}
    #lf-ins .row{display:grid;grid-template-columns:minmax(110px,42%) 1fr 34px;align-items:center;gap:10px;margin:9px 0}
    #lf-ins .row span{font-size:13px;color:#334155}
    #lf-ins .row b{text-align:right;font-variant-numeric:tabular-nums}
    #lf-ins .bar{height:16px;border-radius:4px;background:#cbd5e1;width:0;transition:width .9s cubic-bezier(.2,.8,.2,1)}
    #lf-ins .row.hot .bar{background:#dc2626}
    #lf-ins .row.hot span,#lf-ins .row.hot b{color:#dc2626;font-weight:700}
    #lf-ins .spark h4{margin:0 0 8px;font-size:13px;color:#64748b;font-weight:600}
    #lf-ins .spark .cols{display:flex;align-items:flex-end;gap:10px;height:120px}
    #lf-ins .spark .col{flex:1;text-align:center;font-size:12px;color:#64748b}
    #lf-ins .spark .col i{display:block;background:#fca5a5;border-radius:4px 4px 0 0;height:0;transition:height .9s cubic-bezier(.2,.8,.2,1);margin-bottom:6px}
    #lf-ins .spark .col.last i{background:#dc2626}
    #lf-ins .note{margin-top:18px;padding:12px 14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;color:#991b1b}
    #lf-ins .row.fr span small{display:block;font-size:10.5px;color:#94a3b8;letter-spacing:.02em}
    #lf-ins .row.fr{margin:7px 0}
    #lf-ins .ways{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
    #lf-ins .way{border:1px solid #e2e8f0;border-radius:14px;padding:16px;background:#f8fafc}
    #lf-ins .way i{font-style:normal;display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#2f5bea;color:#fff;font-weight:700;margin-bottom:10px}
    #lf-ins .way small{display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#64748b;font-weight:700}
    #lf-ins .way b{display:block;font-size:17px;margin:2px 0 6px}
    #lf-ins .way p{margin:0;color:#334155;font-size:13.5px}
    #lf-side{position:fixed;top:0;right:0;bottom:0;width:min(28vw,440px);z-index:2147483642;background:#fff;border-left:1px solid #e5e7eb;
      display:none;flex-direction:column;justify-content:safe center;padding:5vh 2.2vw 90px;box-sizing:border-box;overflow:auto;
      font:16px/1.45 system-ui,-apple-system,sans-serif;color:#0f172a;box-shadow:-12px 0 30px rgba(15,23,42,.06)}
    #lf-side .k{font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#2f5bea;font-weight:700;margin-bottom:10px}
    #lf-side h2{font-size:clamp(26px,2.4vw,38px);line-height:1.12;margin:0 0 22px;font-weight:800}
    #lf-side .say{font-size:clamp(16px,1.25vw,20px);color:#334155;margin:0 0 20px}
    #lf-side{transform:translateX(0);animation:lf-side-in .35s ease}
    @keyframes lf-side-in{from{transform:translateX(100%)}to{transform:none}}
    #lf-side .x{all:unset;cursor:pointer;position:absolute;top:12px;right:14px;width:32px;height:32px;border-radius:50%;
      display:grid;place-items:center;font-size:22px;line-height:1;color:#94a3b8}
    #lf-side .x:hover{background:#f1f5f9;color:#0f172a}
    #lf-side .act{all:unset;cursor:pointer;display:block;text-align:center;margin:4px 0 18px;padding:14px 18px;border-radius:12px;background:#2f5bea;color:#fff;font-weight:700;font-size:17px;box-shadow:0 8px 20px rgba(47,91,234,.25)}
    #lf-side .act:disabled{background:#16a34a;box-shadow:none;cursor:default}
    #lf-fake{position:fixed;z-index:2147483641;display:none;max-width:260px;background:#f0fdf4;border:2px solid #22c55e;border-radius:12px;padding:10px 14px;
      font:14px/1.35 system-ui,-apple-system,sans-serif;color:#0f172a;box-shadow:0 10px 24px rgba(15,23,42,.15);animation:lf-side-in .3s ease}
    #lf-fake small{display:block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#15803d}
    #lf-fake b{display:block;font-size:15px;margin:2px 0}
    #lf-fake span{color:#475569;font-size:13px}
    #lf-fake::before{content:'';position:absolute;left:24px;top:-16px;height:14px;border-left:2px dashed #22c55e}
    #lf-fake.up::before{top:auto;bottom:-16px}
    #lf-fake.side::before{left:-18px;top:50%;height:0;width:14px;border-left:0;border-top:2px dashed #22c55e}
    #lf-fake.pill.side::before{border-top-color:#94a3b8}
    #lf-fake.pill.after.side::before{border-top-color:#22c55e}
    #lf-fake.pill{background:#fff;border-color:#94a3b8;padding:8px 10px;min-width:170px}
    #lf-fake.pill::before{border-color:#94a3b8}
    #lf-fake.pill.after{border-color:#22c55e;box-shadow:0 0 0 4px rgba(34,197,94,.2),0 10px 24px rgba(15,23,42,.15)}
    #lf-fake.pill.after::before{border-color:#22c55e}
    #lf-fake .af,#lf-fake.after .b4{display:none}
    #lf-fake.after .af{display:inline}
    #lf-fake.pill small{color:#64748b}
    #lf-fake.pill.after small{color:#15803d}
    #lf-fake .win{height:40px;overflow:hidden;margin-top:4px}
    #lf-fake .reel{transition:transform .55s cubic-bezier(.3,1.45,.55,1)}
    #lf-fake.after .reel{transform:translateY(-40px)}
    #lf-fake .lg{display:flex;align-items:center;gap:6px;height:40px}
    #lf-fake .lg img{height:24px;width:auto}
    #lf-fake .lg em{font-style:normal;font-weight:700;font-size:16px;color:#1d4f91}
    #lf-side .q{display:flex;gap:10px;align-items:center;font-size:14px;font-weight:600;color:#1e3a8a;background:#eff6ff;border-radius:999px;padding:6px 14px 6px 6px;margin:0 0 18px;align-self:flex-start;max-width:calc(100% - 34px)}
    #lf-side .ans{margin:-8px 0 20px;padding:10px 14px;border-left:3px solid #16a34a;background:#f0fdf4;border-radius:0 10px 10px 0;color:#14532d;font-weight:600;font-size:clamp(14px,1.05vw,16px)}
    #lf-side .q i{font-style:normal;flex:none;width:24px;height:24px;border-radius:50%;background:#2f5bea;color:#fff;display:grid;place-items:center;font-size:12px;font-weight:700}
    #lf-side .meter{border:1px solid #e2e8f0;border-radius:14px;padding:12px 16px 10px;margin:0 0 20px;box-shadow:0 6px 18px rgba(15,23,42,.06)}
    #lf-side .meter .mh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:10px}
    #lf-side .meter .mh b{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#64748b}
    #lf-side .meter .mh span{font-size:14px;font-weight:700;text-align:right}
    #lf-side .meter .bar{position:relative;height:12px;border-radius:6px;background:linear-gradient(90deg,#94a3b8 0%,#cbd5e1 22%,#22c55e 38%,#22c55e 62%,#fb923c 78%,#ef4444 100%)}
    #lf-side .meter .bar i{position:absolute;top:-7px;width:6px;height:26px;border-radius:3px;background:#0f172a;transform:translateX(-50%);box-shadow:0 0 0 3px #fff,0 3px 10px rgba(15,23,42,.35);transition:left 1.3s cubic-bezier(.2,.85,.25,1)}
    #lf-side .meter .ends{display:flex;justify-content:space-between;margin-top:7px;font-size:12px;font-weight:600;color:#64748b}
    #lf-side ul{margin:0 0 20px;padding:0;list-style:none}
    #lf-side li{display:flex;gap:10px;align-items:flex-start;margin:0 0 9px;font-size:16px;color:#334155}
    #lf-side li::before{content:'✓';flex:none;width:22px;height:22px;border-radius:50%;background:#dcfce7;color:#15803d;font-size:12px;font-weight:800;display:grid;place-items:center;margin-top:1px}
    #lf-side .copy{display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:center;margin:0 0 20px;padding:12px 14px;border:1px solid #bfdbfe;border-radius:12px;background:#eff6ff}
    #lf-side .copy small{grid-column:1/-1;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#64748b}
    #lf-side .copy span{font-size:17px;font-weight:600;color:#1e3a8a}
    #lf-side .copy button{all:unset;cursor:pointer;padding:5px 10px;border-radius:8px;background:#fff;border:1px solid #bfdbfe;color:#2f5bea;font-size:12px;font-weight:700}
    #lf-side .res{display:grid;gap:8px;margin:0 0 22px}
    #lf-side .res div{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:12px 16px}
    #lf-side .res span{font-size:15px;color:#166534}
    #lf-side .res b{font-size:24px;color:#15803d;font-variant-numeric:tabular-nums;white-space:nowrap}
    #lf-ready{position:fixed;inset:0;z-index:2147483645;background:#fff;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;
      font:600 22px/1.3 system-ui,-apple-system,sans-serif;color:#2f5bea}
    #lf-ready small{font:500 14px system-ui,sans-serif;color:#64748b}`;
  document.head.appendChild(css);
  const bar = document.createElement('div');
  bar.id = 'lf-bar';
  bar.innerHTML = '<button data-a="prev" title="Back (←)">‹</button><span class="ch"></span><span class="ti"></span><span class="ct"></span><button data-a="next" title="Next (→)">›</button>';
  const note = document.createElement('div');
  note.id = 'lf-note'; note.className = 'off';
  const ring = document.createElement('div');
  ring.id = 'lf-ring';
  const ready = document.createElement('div');
  ready.id = 'lf-ready';
  ready.innerHTML = 'Getting the demo ready…<small></small>';
  let readying = false; // true while both intros are being set up behind the start screen; keys are ignored
  const wait = document.createElement('div');
  wait.id = 'lf-wait';
  // An illustrative insight shown over a portal page (the sanctioned-country trend; no country is named). Labelled as illustrative on the card.
  const ins = document.createElement('div');
  ins.id = 'lf-ins';
  // Side panel: what to say and what to show, with the portal beside it (stops with a side: {…}).
  const side = document.createElement('div');
  side.id = 'lf-side';
  document.body.append(ready, wait, ring, note, bar, ins, side);
  let meterAt = 50; // where the balance meter's needle was last, so it slides from there
  const setSide = sd => {
    if (!sd) { side.style.display = 'none'; mainFrame.style.width = '100vw'; return; }
    mainFrame.style.width = 'calc(100vw - min(28vw, 440px))';
    const result = sd.result ? `<div class="res">${SOURCE.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>` : '';
    // Everything in the panel is for the audience (the screen is shared): what the presenter does lives in the note (N).
    const QUESTIONS = ['Is my onboarding getting the balance right?', 'Will I know when it stops working?', 'Will I know the change will work, and can I make it quickly?'];
    side.innerHTML = `<button class="x" type="button" title="Hide the panel (P)">×</button>${sd.q ? `<div class="q"><i>${sd.q}</i>${QUESTIONS[sd.q - 1]}</div>` : ''}${sd.a ? `<div class="ans">${sd.a}</div>` : ''}
      ${sd.meter ? `<div class="meter"><div class="mh"><b>Balance</b><span style="color:${sd.meter[2]}">${sd.meter[1]}</span></div>
        <div class="bar"><i style="left:${meterAt}%"></i></div><div class="ends"><span>Too strict</span><span>Too open</span></div></div>` : ''}
      ${sd.kicker ? `<div class="k">${sd.kicker}</div>` : ''}<h2>${sd.title}</h2>${result}
      <p class="say">${sd.body}</p>
      ${sd.points?.length ? `<ul>${sd.points.map(x => `<li><span>${x}</span></li>`).join('')}</ul>` : ''}
      ${sd.copy ? `<div class="copy"><small>You ask</small><span>“${sd.copy}”</span><button type="button" title="Copy">Copy</button></div>` : ''}
      ${sd.button ? `<button class="act" type="button">${sd.button.label}</button>` : ''}`;
    if (sd.meter) {
      const needle = side.querySelector('.meter i');
      requestAnimationFrame(() => requestAnimationFrame(() => { needle.style.left = sd.meter[0] + '%'; }));
      meterAt = sd.meter[0];
    }
    side.querySelector('.x').addEventListener('click', () => { closeSide(); try { fwin().focus(); } catch (e) { /* ignore */ } });
    const cp = side.querySelector('.copy button');
    if (cp) cp.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(sd.copy); cp.textContent = 'Copied'; } catch (e) { cp.textContent = 'Select and copy'; }
      try { fwin().focus(); } catch (e) { /* ignore */ }
    });
    const btn = side.querySelector('.act');
    if (btn) btn.addEventListener('click', async () => {
      btn.disabled = true;
      if (sd.button.ask) { if (!(await askOrchestrate(sd.copy))) { btn.disabled = false; return; } }
      else setFake(sd.button.fake, 'after');
      btn.textContent = sd.button.done;
      try { fwin().focus(); } catch (e) { /* ignore */ }
    });
    side.style.display = 'flex';
    ins.style.right = 'min(28vw, 440px)'; // a card over the page stays beside the panel
  };
  const closeSide = () => { side.style.display = 'none'; mainFrame.style.width = '100vw'; ins.style.right = '0'; };

  // Fake edits on the canvas, from a side-panel button: drawn on screen only, nothing in the workflow changes.
  // Each one re-applies itself every tick (the canvas re-renders) and puts a tag beside the KYC step.
  const fakeTag = document.createElement('div');
  fakeTag.id = 'lf-fake';
  document.body.append(fakeTag);
  let fake = null; // { key, state: 'before' | 'after' }
  const kycNode = doc => doc?.querySelector('.react-flow__node[data-id^="step_kyc"]');
  /* @include logos.js */
  const logo = (k, word = '') => `<span class="lg"><img src="${VENDOR_LOGOS[k]}" alt="">${word ? `<em>${word}</em>` : ''}</span>`;
  const FAKES = {
    // Experian → Equifax on the identity check: the step's provider badge, and a pill whose logo flicks up to the new one.
    equifax: { badge: { before: 'EXPERIAN', after: 'EQUIFAX' },
      html: `<small><span class="b4">Provider</span><span class="af">✓ Switched</span></small>
        <div class="win"><div class="reel">${logo('experian')}${logo('equifax')}</div></div>` },
  };
  const setFake = (key, state) => { fake = { key, state }; };
  const fakeTick = setInterval(() => {
    const node = fake && FAKES[fake.key] && kycNode(fdoc());
    if (!node) { fakeTag.style.display = 'none'; return; }
    const F = FAKES[fake.key], after = fake.state === 'after';
    const badge = F.badge && [...node.querySelectorAll('*')].find(e => e.children.length === 0 && /^(TESTBED|EXPERIAN|EQUIFAX)$/i.test(e.textContent.trim()));
    if (badge && badge.textContent !== F.badge[fake.state]) {
      badge.textContent = F.badge[fake.state];
      badge.style.cssText += after ? ';background:#16a34a!important;color:#fff!important' : ';background:#1d4f91!important;color:#fff!important';
    }
    const box = (node.querySelector('.task-node-container') || node);
    box.style.boxShadow = after ? '0 0 0 3px #22c55e' : '0 0 0 3px #94a3b8';
    let r = box.getBoundingClientRect();
    if (!r.width) { fakeTag.style.display = 'none'; return; }
    // Simulate's run card (a canvas panel) can cover the step: drag the canvas down once so it's clear.
    const doc = node.ownerDocument, win = doc.defaultView;
    const over = [...doc.querySelectorAll('.react-flow__panel')].map(p => p.getBoundingClientRect())
      .find(p => p.width && r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top);
    if (over && !node.__lfPanned) {
      node.__lfPanned = true;
      const pane = doc.querySelector('.react-flow__pane'), pr = pane.getBoundingClientRect();
      const x = pr.right - 60, y0 = pr.bottom - 120, dy = over.bottom - r.top + 24;
      const ev = (t, el, y) => el.dispatchEvent(new win.MouseEvent(t, { bubbles: true, cancelable: true, view: win, clientX: x, clientY: y, button: 0, buttons: t === 'mouseup' ? 0 : 1 }));
      ev('mousedown', pane, y0);
      for (let i = 1; i <= 6; i++) ev('mousemove', doc, y0 + dy * i / 6);
      ev('mouseup', doc, y0 + dy);
      r = box.getBoundingClientRect();
    }
    if (fakeTag.dataset.k !== fake.key) { fakeTag.innerHTML = F.html; fakeTag.dataset.k = fake.key; }
    fakeTag.classList.toggle('after', after); // the reel slides up (CSS) when this turns on
    fakeTag.classList.toggle('pill', !!F.badge);
    // Below the step, else beside it (Simulate stacks the steps), else above it: the first spot that
    // stays on screen and doesn't cover another step.
    const w = fakeTag.offsetWidth, h = fakeTag.offsetHeight;
    const others = [...node.parentElement.querySelectorAll('.react-flow__node')].filter(n => n !== node).map(n => n.getBoundingClientRect());
    const clear = (x, y) => x + w < innerWidth - 8 && y > 60 && y + h < innerHeight - 80
      && !others.some(o => x < o.right && x + w > o.left && y < o.bottom && y + h > o.top);
    const spots = [['down', r.left, r.bottom + 14], ['side', r.right + 18, r.top + r.height / 2 - h / 2], ['up', r.left, r.top - 14 - h]];
    const [where, x, y] = spots.find(([, x, y]) => clear(x, y)) || spots[2];
    fakeTag.classList.toggle('up', where === 'up');
    fakeTag.classList.toggle('side', where === 'side');
    Object.assign(fakeTag.style, { display: 'block', left: x + 'px', top: y + 'px' });
  }, 150);
  // Talk to the AI: type the line into Orchestrate's "Describe it in one sentence" box, at a watchable pace, and send it.
  const askOrchestrate = async text => {
    const doc = fdoc(), win = fwin();
    const box = doc && [...doc.querySelectorAll('input,textarea')].find(e => /describe it in one sentence|ask anything/i.test(e.placeholder || ''));
    if (!box) { alert('Open Orchestrate workflow first (the "What do you onboard?" page).'); return false; }
    const proto = box.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
    const set = v => { Object.getOwnPropertyDescriptor(proto, 'value').set.call(box, v); box.dispatchEvent(new win.Event('input', { bubbles: true })); };
    box.focus();
    for (let k = 1; k <= text.length; k++) { set(text.slice(0, k)); await sleep(22); }
    await sleep(300);
    for (const type of ['keydown', 'keypress', 'keyup'])
      box.dispatchEvent(new win.KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    return true;
  };
  // Sanctioned countries on the risk policy's "Risk per country" lists. They're really 100 (Unacceptable) already,
  // so 'before' shows them at 51, the score the other high-risk countries get (High risk: review, not fail), and the
  // side-panel button counts them up to 100 with an Unacceptable tag. Screen only: the policy isn't edited.
  const SANCTIONED = /\b(Iran|Myanmar|Korea, Democratic People's Republic of)$/;
  const sanctionApply = doc => {
    if (fake?.key !== 'sanction' || !doc) return;
    const after = fake.state === 'after';
    for (const row of doc.querySelectorAll('.MuiDataGrid-row')) {
      if (!SANCTIONED.test(row.dataset.id || '')) continue;
      const cell = row.querySelector('[data-field="score"]');
      if (!cell) continue;
      const want = after ? 100 : 51;
      const name = row.querySelector('[data-field="name"]');
      const tagged = !!name?.querySelector('.lf-tag');
      if (cell.__lfShown === want && cell.querySelector('b') && tagged === (after && !cell.__lfCounting)) continue; // (a React re-render drops ours)
      const from = cell.__lfShown;
      cell.__lfShown = want;
      cell.title = String(want);
      const paint = (n, tag) => {
        cell.innerHTML = `<b style="font-weight:${tag ? 700 : 400};color:${tag ? '#b91c1c' : 'inherit'}">${n}</b>`;
        name?.querySelector('.lf-tag')?.remove();
        if (tag && name) name.insertAdjacentHTML('beforeend', ' <span class="lf-tag" style="margin-left:8px;padding:2px 8px;border-radius:999px;'
          + 'background:#fee2e2;color:#b91c1c;font:600 11px/1.6 system-ui,sans-serif;white-space:nowrap">Unacceptable · fails</span>');
      };
      if (after && from === 51) { // the change happening on screen: count up, and flash the row
        row.style.transition = 'background-color .6s ease';
        row.style.backgroundColor = '#fef2f2';
        const t0 = performance.now(), win = doc.defaultView;
        cell.__lfCounting = true;
        // A timer, not requestAnimationFrame: that pauses whenever the tab isn't in front, which would leave it half-way.
        const step = () => { const k = Math.min(1, (performance.now() - t0) / 700); if (cell.__lfShown !== 100) return;
          if (k === 1) cell.__lfCounting = false;
          paint(Math.round(51 + 49 * (1 - Math.pow(1 - k, 3))), k === 1); if (k < 1) win.setTimeout(step, 16); };
        step();
      } else {
        paint(want, after);
        row.style.backgroundColor = after ? '#fef2f2' : '';
      }
    }
  };
  setInterval(() => { try { sanctionApply(fdoc()); } catch (e) { /* page loading */ } }, 120);
  const clearFake = () => {
    fake = null; fakeTag.style.display = 'none'; fakeTag.dataset.k = '';
    try { const n = kycNode(fdoc()); const box = n && (n.querySelector('.task-node-container') || n); if (box) box.style.boxShadow = ''; } catch (e) { /* ignore */ }
  };
  // "Why are customers failing?" from the FrankieOne API (a snapshot: node fail-reasons.mjs, then node build.js).
  // The Analytics charts are a ThoughtSpot embed the bookmark can't scroll, so stop src-trend shows this card instead.
  const FAIL_REASONS = /* @include fail-reasons.json */;
  const IRAN = {
    rows: [['Driver\'s licence', 24, true], ['Passport', 9], ['National ID card', 3], ['Other', 1]],
    weeks: [['3 wks ago', 2], ['2 wks ago', 3], ['Last wk', 9], ['This wk', 23]],
  };
  // The data-source switch: illustrative changes only (no starting rate, so nothing contradicts the live Analytics page).
  const SOURCE = [['Passed straight through', '+17 points'], ['KYC not-found failures', '−75%'], ['Sent to review', '−11 points']];
  const showInsight = kind => {
    if (kind === 'failReasons') {
      const F = FAIL_REASONS, max = Math.max(...F.rows.map(r => r[2]));
      const asOf = new Date(F.asOf).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
      const [topLabel, topCode, topN] = F.rows[0];
      ins.innerHTML = `<div class="card"><div class="qq"><i>2</i>Will I know when it stops working?</div><span class="tag">From the FrankieOne API · ${asOf}</span>
        <h3>Why are customers failing?</h3><p class="sub">Issues raised on failed onboarding runs: ${F.failedRuns} of ${F.runs} runs failed. A failed run can raise several.</p>
        <div>${F.rows.map(([l, code, n], k) => `<div class="row fr${k === 0 ? ' hot' : ''}"><span>${l}<small>${code}</small></span><div class="bar" data-w="${n / max * 100}"></div><b>${n}</b></div>`).join('')}</div>
        <div class="note"><b>${topLabel} on ${topN} of ${F.failedRuns} failed runs.</b> The customer couldn't be found in the data source, so name, date of birth and ID couldn't be matched either.</div></div>`;
      ins.style.display = 'flex';
      requestAnimationFrame(() => requestAnimationFrame(() => ins.querySelectorAll('.bar').forEach(b => { b.style.width = b.dataset.w + '%'; })));
      return;
    }
    if (kind === 'kybWays') {
      const ways = [
        ['Your systems', 'Through the API', 'Your onboarding sends the business name and ABN. FrankieOne runs the workflow and sends back the result.'],
        ['Your team', 'In the portal', 'Search the registry, pick the company, create it. Ownership, owners and checks follow. We\'ll do this one now.'],
        ['The business', 'A KYB onboarding form', 'Send the business a link. It fills in its own details and uploads documents like a trust deed.'],
      ];
      ins.innerHTML = `<div class="card"><span class="tag">KYB</span><h3>Three ways to bring a business in</h3>
        <p class="sub">However it arrives, it goes through the same workflow.</p>
        <div class="ways">${ways.map(([who, how, what], k) => `<div class="way"><i>${k + 1}</i><small>${who}</small><b>${how}</b><p>${what}</p></div>`).join('')}</div></div>`;
      ins.style.display = 'flex';
      return;
    }
    if (kind !== 'iranTrend') return;
    const max = Math.max(...IRAN.rows.map(r => r[1])), wmax = Math.max(...IRAN.weeks.map(w => w[1]));
    ins.innerHTML = `<div class="card"><div class="qq"><i>2</i>Will I know when it stops working?</div><span class="tag">Example insight · illustrative data</span>
      <h3>Applicants from sanctioned countries</h3><p class="sub">Last 4 weeks, by the ID document they used</p>
      <div class="grid"><div>${IRAN.rows.map(([l, n, hot]) => `<div class="row${hot ? ' hot' : ''}"><span>${l}</span><div class="bar" data-w="${n / max * 100}"></div><b>${n}</b></div>`).join('')}</div>
      <div class="spark"><h4>Applicants from sanctioned countries, by week</h4><div class="cols">${IRAN.weeks.map(([l, n], k) => `<div class="col${k === IRAN.weeks.length - 1 ? ' last' : ''}"><i data-h="${n / wmax * 100}"></i>${n}<br>${l}</div>`).join('')}</div></div></div>
      <div class="note"><b>Up from 3 to 23 in four weeks.</b> Your risk policy scores them higher, but doesn't stop them outright yet.</div></div>`;
    ins.style.display = 'flex';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      ins.querySelectorAll('.bar').forEach(b => { b.style.width = b.dataset.w + '%'; });
      ins.querySelectorAll('.col i').forEach(b => { b.style.height = (b.dataset.h * 0.9) + 'px'; }); // of the 120px chart
    }));
  };
  bar.addEventListener('click', e => { const a = e.target.closest('button')?.dataset.a; if (a === 'next') next(); if (a === 'prev') prev(); });

  // ---- Helpers ----
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const waitFor = async (fn, ms = 15000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      try { const v = fn(); if (v) return v; } catch (e) { /* page still loading */ }
      await sleep(250);
    }
    return null;
  };
  const pathNow = (f = frame) => { try { return fwin(f).location.pathname; } catch (e) { return ''; } };
  // Page changes go behind a curtain in the page's own background colour: the page fades out, the next one loads
  // and settles (left menu shut, no more layout changes), then fades in. No white flash, no jump.
  const curtainUp = async () => {
    let bg = '';
    try { bg = getComputedStyle(fdoc().querySelector('main') || fdoc().body).backgroundColor; } catch (e) { /* ignore */ }
    wait.style.background = bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg) ? bg : '#f8fafc';
    wait.style.display = 'block';
    void wait.offsetWidth; // so the fade runs
    wait.classList.add('on');
    await sleep(280);
  };
  const curtainDown = () => {
    wait.classList.remove('on');
    setTimeout(() => { if (!wait.classList.contains('on')) wait.style.display = 'none'; }, 320);
  };
  // Waits until the page stops changing: its left menu is shut and nothing has moved for a moment.
  const settle = async () => {
    await waitFor(() => fdoc()?.__lfNavShut, 2500);
    const doc = fdoc();
    if (!doc?.body) return;
    let last = Date.now();
    const mo = new doc.defaultView.MutationObserver(() => { last = Date.now(); });
    mo.observe(doc.body, { childList: true, subtree: true, attributes: true });
    const end = Date.now() + 3000;
    while (Date.now() - last < 450 && Date.now() < end) await sleep(100);
    mo.disconnect();
  };
  const open = async (path, reload, f = frame) => {
    if (reload || pathNow(f) !== path) {
      fwin(f).location.href = location.origin + path;
      await sleep(400);
      await waitFor(() => fdoc(f)?.readyState === 'complete' && pathNow(f) === path && fdoc(f).body?.children.length > 0);
    }
  };

  // Opens a workflow in Workflow Builder in frame f and runs the presenter on it (unless it's already running there).
  // Each intro runs on its own workflow: moving a frame between them starts from a fresh Workflow Builder page.
  const startIntro = async (f, name) => {
    const win = () => fwin(f);
    if (win().__lfPresenter && win().__lfIntroWorkflow === name) return;
    const other = win().__lfIntroWorkflow && win().__lfIntroWorkflow !== name;
    if (other) { try { win().__lfPresenter?.exit(); } catch (e) { /* page going anyway */ } }
    await open('/experimental/workflows', other || !!win().__lfIntroWorkflow, f);
    const row = await waitFor(() => [...fdoc(f).querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === name), 20000);
    row?.click();
    await waitFor(() => fdoc(f).querySelectorAll('.react-flow__node').length > 3);
    await sleep(600);
    win().__lfIntroWorkflow = name;
    // Setting up out of sight clicks through the builder's dialogs, which can pull the keyboard into this frame.
    // Until this frame is the one on screen, any key that lands here goes to the one that is.
    // Only real key presses: set-up sends its own Escape keys to close the builder's dialogs, and those must stay here.
    win().addEventListener('keydown', e => {
      if (readying && e.isTrusted) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (f === frame || !e.isTrusted) return;
      e.preventDefault(); e.stopImmediatePropagation();
      forward(e.key);
    }, true);
    runPresenter(win());
    await waitFor(() => win().__lfPresenter && !win().__lfBusy, 30000); // set-up (adding steps) finishes
  };
  let preload = null;

  // ---- Finding Diane ----
  const dianeOnList = doc => {
    for (const row of doc.querySelectorAll('[role="row"]')) {
      const hasName = [...row.querySelectorAll('div,span,p,a')].some(e => e.children.length === 0 && e.textContent.trim() === 'DIANE NICHOLSON');
      const href = (row.closest('a') || row.querySelector('a'))?.getAttribute('href') || '';
      const id = (href.match(/\/entities\/individual\/([0-9a-f-]{36})/) || [])[1];
      if (hasName && id) return id; // the list is newest first
    }
    return '';
  };
  const findDiane = async () => {
    await open('/app/entities');
    dianeId = await waitFor(() => dianeOnList(fdoc()), 20000) || '';
    if (!dianeId) alert('Couldn\'t find DIANE NICHOLSON on the Entities list. Run the demo reset, then try again.');
  };

  // ---- Finding Booth ----
  const orgOnList = (doc, name) => {
    for (const row of doc.querySelectorAll('[role="row"]')) {
      const hasName = [...row.querySelectorAll('div,span,p,a')].some(e => e.children.length === 0 && e.textContent.trim() === name);
      const href = (row.closest('a') || row.querySelector('a'))?.getAttribute('href') || '';
      const id = (href.match(/\/entities\/organization\/([0-9a-f-]{36})/) || [])[1];
      if (hasName && id) return id; // the list is newest first
    }
    return '';
  };
  const findBooth = async () => {
    // Usually you're already on its page, straight after creating it.
    const here = (pathNow().match(/\/entities\/organization\/([0-9a-f-]{36})/) || [])[1];
    if (here) { boothId = here; return; }
    await open('/app/entities');
    boothId = await waitFor(() => orgOnList(fdoc(), 'BOOTH CORPORATION PTY LTD'), 20000) || '';
    if (!boothId) alert('Couldn\'t find BOOTH CORPORATION PTY LTD. Create it at "Onboard a business", or run the demo reset.');
  };

  // ---- Stops ----
  let i = Math.min(+(window.__lfShellStart || 0), STOPS.length - 1), token = 0, ringTarget = null; // __lfShellStart: testing only
  const draw = () => {
    const s = STOPS[i];
    bar.querySelector('.ch').textContent = s.ch;
    bar.querySelector('.ti').textContent = s.title;
    bar.querySelector('.ct').textContent = `${i + 1} / ${STOPS.length}`;
    note.textContent = (s.note || '') + ' · built /*__BUILT__*/'; // the build time, so a stale bookmark is easy to spot
  };
  const go = async () => {
    const my = ++token;
    const s = STOPS[i];
    ins.style.display = 'none';
    curtainDown(); // a stop left part-way (key pressed while loading) mustn't leave the curtain up
    // A stop with fake: [key, state] shows that fake edit (the switch stays visible on Simulate); others clear it.
    if (s.fake) setFake(s.fake[0], s.fake[1]); else clearFake();
    // The page comes first, full width; the side panel slides in once it's loaded. Stops on the same page
    // (no path of their own) just swap the panel's text.
    if (s.intro || !s.side || s.path) closeSide();
    draw();
    ringTarget = null;
    if (s.intro) {
      bar.classList.add('off');
      const hasKyb = STOPS.some(x => x.intro === KYB_WORKFLOW);
      const frameFor = wf => wf === KYB_WORKFLOW ? kybFrame : mainFrame;
      if (hasKyb && !kybFrame) kybFrame = makeFrame('');
      // A track with the KYB intro: the first time into either intro, set up both, in the running order, behind
      // the start screen. Nothing runs in the background once you're presenting, and switching between them is instant.
      if (hasKyb && !preload) {
        readying = true;
        ready.style.display = 'flex';
        const step = t => { ready.querySelector('small').textContent = t; };
        const intros = [...new Set(STOPS.filter(x => x.intro).map(x => x.intro))];
        preload = (async () => {
          for (const [k, wf] of intros.entries()) {
            step(`${wf === KYB_WORKFLOW ? 'Business' : 'Individual'} workflow (${k + 1} of ${intros.length})`);
            await startIntro(frameFor(wf), wf).catch(() => {});
          }
          [kybFrame, mainFrame].forEach(f => { try { fwin(f).__lfPresenter?.refit?.(); } catch (e) { /* ignore */ } });
          await sleep(1000); // let the re-fit settle
        })();
        await preload;
        readying = false;
        ready.style.display = 'none';
      }
      const f = frameFor(s.intro);
      show(f);
      if (preload) await preload;
      if (my !== token) return;
      await startIntro(f, s.intro); // already running: returns at once
      // Which part of that intro this stop is: the walkthrough, or the three questions (kyc-future).
      try { fwin(f).__lfPresenter?.segment?.(s.segment || 'main'); } catch (e) { /* ignore */ }
      try { fwin(f).__lfPresenter?.refit?.(); } catch (e) { /* ignore */ }
      // A set-up problem from while it was hidden is shown now, once.
      const err = fwin(f).__lfSetupError;
      if (err) { fwin(f).__lfSetupError = ''; alert(err); }
      return;
    }
    show(mainFrame);
    bar.classList.remove('off');
    let curtain = false;
    try {
      if (s.newBooth) boothId = ''; // a new business is about to be created: pick it up afresh afterwards
      const path0 = typeof s.path === 'function' ? s.path() : s.path;
      if ((s.booth && !boothId) || (s.diane && !dianeId) || (path0 && (s.reload || pathNow() !== path0))) {
        curtain = true;
        await curtainUp();
        if (my !== token) return;
      }
      if (s.booth && !boothId) await findBooth();
      if (s.diane && !dianeId) await findDiane();
      const path = typeof s.path === 'function' ? s.path() : s.path;
      if (path) await open(path, s.reload);
      if (s.diane || s.booth) await waitFor(() => entityReady(fdoc()));
      if (curtain) await settle();
      if (my !== token) return;
      if (curtain) { curtain = false; curtainDown(); }
      if (s.click) {
        const el = await waitFor(() => s.click(fdoc()));
        if (my !== token) return;
        el?.click();
        await sleep(500);
      }
      if (s.ring) ringTarget = await waitFor(() => s.ring(fdoc()), 8000);
    } finally { if (my === token && curtain) curtainDown(); }
    if (s.editor && my === token) {
      const hide = await waitFor(() => fdoc().querySelector('button[title="Hide components"]'), 4000);
      if (my === token) hide?.click();
    }
    if (s.side && my === token) setSide(s.side);
    if (s.overlay && my === token) showInsight(s.overlay);
  };
  const next = () => { if (i < STOPS.length - 1) { i += 1; go(); } };
  const prev = () => { if (i > 0) { i -= 1; go(); } };

  // Keep the ring on its button as the page scrolls.
  const ringTick = setInterval(() => {
    const el = ringTarget;
    if (!el || !el.isConnected) { ring.style.display = 'none'; return; }
    const r = el.getBoundingClientRect();
    if (!r.width) { ring.style.display = 'none'; return; }
    // Hide the ring once its button is covered or gone from view (e.g. the page moved on).
    let hit = null;
    try { hit = fdoc().elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); } catch (e) { /* ignore */ }
    if (!hit || !(hit === el || el.contains(hit) || hit.contains(el))) { ring.style.display = 'none'; return; }
    Object.assign(ring.style, { display: 'block', left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
  }, 120);

  // ---- Keys (the frame has focus most of the time, so listen there too) ----
  const dbg = { hooks: 0, keys: [] }; // diagnostics, read with window.__lfShell.dbg
  const onKey = e => {
    dbg.keys.push(e.key + '@' + (e.view === window ? 'top' : 'frame') + ':' + (e.defaultPrevented ? 'prevented' : 'ok'));
    // Only the page on screen (or the outer page) drives the demo. A frame underneath can still carry an old copy of
    // this listener from when it was on screen; a real key press that lands there goes to the slides on screen.
    if (e.view && e.view !== window && e.view !== fwin()) {
      if (e.isTrusted) { e.preventDefault(); e.stopImmediatePropagation(); forward(e.key); }
      return;
    }
    const t = e.target;
    if (t && (/input|textarea|select/i.test(t.tagName) || t.isContentEditable)) return;
    if (e.defaultPrevented) return;
    const k = e.key;
    const nav = /^(ArrowRight|ArrowLeft|PageDown|PageUp| )$/.test(k);
    if (readying) { if (e.isTrusted) e.preventDefault(); return; } // set-up's own Escapes must still close dialogs
    if (STOPS[i].intro && nav) {
      // The intro belongs to the presenter. Until it has finished setting up, ignore the keys.
      if (!fwin().__lfPresenter || fwin().__lfBusy) { e.preventDefault(); return; }
      // A key pressed on the outer page (focus not in the frame): pass it to the presenter.
      if (e.view === window) {
        e.preventDefault();
        // Aim it at the page, like a real key press, so the presenter (listening on the way down) sees it first.
        const d = fdoc();
        (d.activeElement || d.body).dispatchEvent(new (fwin().KeyboardEvent)('keydown', { key: k, bubbles: true, cancelable: true }));
        return;
      }
      // Otherwise the presenter let it through: it was past its last slide (or before its first).
    }
    if (k === 'ArrowRight' || k === 'PageDown') next();
    else if (k === 'ArrowLeft' || k === 'PageUp') prev();
    else if (k === 'n' || k === 'N') note.classList.toggle('off');
    else if (k === 'h' || k === 'H') bar.classList.toggle('off');
    else if (k === 'p' || k === 'P') { // hide or bring back this stop's side panel
      if (side.style.display === 'flex') closeSide(); else if (STOPS[i].side && !STOPS[i].intro) setSide(STOPS[i].side);
    }
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);

  // ---- Demo-pass fixes ----
  // (The address bar is NOT kept in step: changing the outer URL makes the portal underneath reload the page.)
  let obs = null, raf = 0, busy = false;
  const apply = () => {
    if (busy) return;
    busy = true;
    try {
      const doc = fdoc();
      if (!doc?.body) return;
      hook(); // re-attaches the key listener if this page lost it (runs every second and on every change)
      if (doc.title) document.title = doc.title;
      lfFixes(doc);
      sanctionApply(doc); // before the grid paints, so the real scores never flash up
      // The portal's left menu squeezes every page, so close it once per page load (it doesn't remember).
      if (!doc.__lfNavShut) {
        const shut = doc.querySelector('[data-qa="navbar-collapse-menu-cta"]');
        if (shut) { doc.__lfNavShut = true; shut.click(); }
      }
    } finally { busy = false; }
  };
  // Each page in the frame needs our key listener. Some portal pages call document.open() after loading,
  // which wipes every listener, so check it's still there (a private ping) rather than trusting a flag.
  const alive = doc => { const ev = new (doc.defaultView.Event)('lf-ping'); doc.dispatchEvent(ev); return ev.lfAlive === true; };
  const hook = () => {
    const doc = fdoc(), win = fwin();
    if (!doc?.body || alive(doc)) return;
    dbg.hooks += 1;
    doc.addEventListener('lf-ping', e => { e.lfAlive = true; });
    doc.addEventListener('keydown', e => onKey(e)); // a fresh function per page (reusing onKey itself didn't attach)
    try { obs?.disconnect(); } catch (e) { /* the previous page's observer may already be gone */ }
    try {
      obs = new win.MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(apply); });
      obs.observe(doc.body, { childList: true, subtree: true, characterData: true });
    } catch (e) { /* the 1-second poll still applies the fixes */ }
    try { win.focus(); } catch (e) { /* ignore */ }
    setTimeout(apply, 0);
  };
  const poll = setInterval(apply, 1000);

  const forward = k => {
    const d = fdoc();
    (d.activeElement || d.body).dispatchEvent(new (fwin().KeyboardEvent)('keydown', { key: k, bubbles: true, cancelable: true }));
    try { fwin().focus(); } catch (e) { /* ignore */ }
  };
  window[KEY] = { dbg, active: () => fwin(), forward, off: () => {
    obs?.disconnect(); clearInterval(poll); clearInterval(ringTick); delete window[KEY];
    let url = location.href;
    try { url = fwin().location.href; } catch (e) { /* keep current */ }
    location.href = url;
  } };

  draw();
  mainFrame.addEventListener('load', () => { if (!go.started) { go.started = true; go(); } }, { once: true });
})();
