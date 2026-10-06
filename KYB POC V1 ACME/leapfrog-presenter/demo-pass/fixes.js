/* Shared demo-pass fixes (LOCAL ONLY). Included by demo-pass.js and the shell at build time.
   lfFixes(doc) fixes whatever portal page `doc` is showing. Screen only. */
const lfFixes = (() => {
  // ---- What to fix ----
  // Onboarding runs to show as passed: entity name (exactly as the portal shows it) → workflow name. Empty now:
  // Diane's onboarding run shows as it really is (ID, selfie and identity pass; AML finds possible matches that
  // Level 2 resolves for real, so the risk recalculates).
  const PASS_RUNS = {};
  // Entities whose pages only get the card fixes (name, licence number, address), with no change to any result.
  const FIX_ONLY = new Set(['DIANE NICHOLSON']);
  // Entities created from the sample licence alone (the OCR misread becomes their name): every run passes.
  const NAME_FIX = { 'DIANE PASSALL': 'DIANE PASSALL NICHOLSON' };
  // The sample VIC licence as printed. UAT OCR reads the middle name as the surname and misreads the number.
  const MIDDLE_NAME = 'PASSALL';
  const stripSurname = v => v.replace(/^NICHOLSON\s+/, '');
  const FIELD_FIX = {
    'Document Number': '11111111', 'Licence Number': '11111111',
    'Family Name': 'NICHOLSON', 'Residential Address': stripSurname, 'Address Line1': stripSurname,
  };
  // The two data sources the name and date of birth "match" in (the AUS two-source workflow).
  const SOURCES = ['Australian Gov ID - Drivers Licence', 'Australian Credit Bureau'];

  const TARGETS = new Set(Object.keys(NAME_FIX).concat(Object.values(NAME_FIX)));
  const TICK = 'M12 2C6.5 2 2 6.5 2 12S6.5 22 12 22 22 17.5 22 12 17.5 2 12 2M10 17L5 12L6.41 10.59L10 14.17L17.59 6.58L19 8L10 17Z';
  const FAIL_WORDS = ['Failed', 'Manually failed', 'Fail'];
  const BAD = /tertiary-(red|yellow)-(\d+)/g;

  const cls = el => (typeof el.className === 'string' ? el.className : '');
  // Swap the portal's red / yellow classes for its own green ones (the shades a passed entity uses).
  const green = el => {
    const c = cls(el);
    if (!/tertiary-(red|yellow)-/.test(c)) return;
    el.className = c.replace(BAD, (_, _c, n) => 'tertiary-green-' + (+n >= 600 ? '600' : n));
  };
  const tickSvg = size => `<div class="text-tertiary-green-600"><svg viewBox="0 0 24 24" role="presentation" data-name="mdiCheckCircle" style="width:${size};height:${size}"><path d="${TICK}" style="fill:currentcolor"></path></svg></div>`;
  const leaf = (root, sel, words) => [...root.querySelectorAll(sel)].filter(e => e.children.length === 0 && words.includes(e.textContent.trim()));
  const texts = function* (doc, root) {
    const w = doc.createTreeWalker(root, 4 /* SHOW_TEXT */);
    let n;
    while ((n = w.nextNode())) yield n;
  };

  const fixNames = (doc, root) => {
    for (const n of texts(doc, root)) {
      const want = NAME_FIX[n.nodeValue.trim().toUpperCase()];
      if (want && n.nodeValue.trim() !== want) n.nodeValue = want;
    }
  };

  const fixFields = (doc, root) => {
    [...root.querySelectorAll('p')].forEach(label => {
      const fix = FIELD_FIX[label.textContent.trim()];
      const value = fix && label.nextElementSibling;
      if (!value) return;
      for (const n of texts(doc, value)) {
        const cur = n.nodeValue.trim();
        if (!cur) continue;
        const want = typeof fix === 'function' ? fix(cur) : fix;
        if (cur !== '-' && cur !== want) n.nodeValue = want;
        break;
      }
    });
    // OCR comparison pop-up: add a Middle Name row under Given Name, in both columns.
    [...root.querySelectorAll('.grid')].forEach(grid => {
      if (grid.querySelector('[data-lf-mid]')) return;
      const givens = [...grid.children].filter(c => c.firstElementChild?.textContent.trim() === 'Given Name');
      if (givens.length !== 2) return;
      let after = givens[1];
      givens.forEach(g => {
        const row = g.cloneNode(true);
        row.dataset.lfMid = '1';
        row.firstElementChild.textContent = 'Middle Name';
        if (row.lastElementChild !== row.firstElementChild) row.lastElementChild.textContent = MIDDLE_NAME;
        after.after(row);
        after = row;
      });
    });
  };

  // Every change to a run is recorded, so it can be undone when another run is opened. React reuses the
  // same elements between runs and only redraws what changed, so a leftover "Low risk" would otherwise stick.
  let mods = [];
  const track = (el, read, write, value) => {
    const old = read(el);
    if (old === value) return;
    write(el, value);
    mods.push({ el, read, write, old, value });
  };
  const rText = el => el.textContent, wText = (el, v) => { el.textContent = v; };
  const rCls = el => el.getAttribute('class') || '', wCls = (el, v) => el.setAttribute('class', v);
  const rDisp = el => el.style.display, wDisp = (el, v) => { el.style.display = v; };
  const rHtml = el => el.innerHTML, wHtml = (el, v) => { el.innerHTML = v; };
  const rIcon = el => el.getAttribute('data-name') + '|' + (el.querySelector('path')?.getAttribute('d') || '');
  const wIcon = (el, v) => { const [n, d] = v.split('|'); el.setAttribute('data-name', n); el.querySelector('path')?.setAttribute('d', d); };
  const setText = (el, v) => track(el, rText, wText, v);
  const setCls = (el, v) => track(el, rCls, wCls, v);
  const hide = el => track(el, rDisp, wDisp, 'none');
  const greenT = el => { const c = cls(el); if (/tertiary-(red|yellow)-/.test(c)) setCls(el, c.replace(BAD, (_, _c, n) => 'tertiary-green-' + (+n >= 600 ? '600' : n))); };
  // Undo, but only where the portal hasn't since redrawn the element itself.
  const undo = () => {
    for (const m of mods.reverse()) if (m.el.isConnected && m.read(m.el) === m.value) m.write(m.el, m.old);
    mods = [];
  };

  // A status chip (Failed / Manually failed) → Passed, in the portal's green.
  const passChip = span => { setText(span, 'Passed'); greenT(span.parentElement); };

  // The run on screen: every check passed, low risk.
  const passRun = main => {
    // 1. Red ✕ and yellow ! status icons → green ticks (step tracker and card headers).
    main.querySelectorAll('svg[data-name="mdiCloseCircle"], svg[data-name="mdiAlertCircle"]').forEach(svg => {
      const wrap = svg.parentElement;
      if (!/tertiary-(red|yellow)-/.test(cls(wrap))) return;
      if (svg.closest('[data-qa="workflow-events-key-source-match-container"]')) return; // keep "No Match" rows (address) red
      track(svg, rIcon, wIcon, 'mdiCheckCircle|' + TICK);
      setCls(wrap, cls(wrap).replace(BAD, 'tertiary-green-600'));
    });

    // 2. Failed / Manually failed chips in the run, and the run's status menu → Passed.
    leaf(main, 'span', FAIL_WORDS).forEach(s => { if (!s.closest('[data-qa^="workflow-tab-"]')) passChip(s); });

    // 3. Check cards: grey border, no red message, no Resolve.
    main.querySelectorAll('div.rounded-1\\.5.flex.flex-col.border').forEach(card => {
      if (!/border-tertiary-(red|yellow)-/.test(cls(card))) return;
      setCls(card, cls(card).replace(/border-tertiary-(red|yellow)-\d+/, 'border-tertiary-grey-200'));
      card.querySelectorAll('p').forEach(p => { if (/tertiary-red-/.test(cls(p))) hide(p); });
    });
    main.querySelectorAll('button').forEach(b => { if (b.textContent.trim() === 'Resolve') hide(b.closest('a') || b); });

    // 4. Name and date of birth matched in two sources (address is left as it is, as on a real pass).
    main.querySelectorAll('[data-qa="workflow-events-key-label-and-sources-label"]').forEach(label => {
      if (!['Full Name', 'Date of Birth'].includes(label.textContent.trim())) return;
      const box = label.closest('.grid')?.querySelector('[data-qa="workflow-events-key-source-match-container"]');
      if (!box || box.querySelector('[data-lf-src]')) return;
      track(box, rHtml, wHtml, `<span data-lf-src class="inline-flex shrink-0 items-center rounded-[6px] px-[10px] py-[3px] text-xs font-semibold bg-tertiary-green-100 text-tertiary-green-600">${SOURCES.length}</span>
        <div class="flex flex-col gap-1 py-[3px]">${SOURCES.map(s => `<div class="flex items-center gap-1">${tickSvg('0.75rem')}<span class="text-tertiary-grey-500 text-xs font-medium">${s}</span></div>`).join('')}</div>`);
    });

    // 5. The document's "No Match" / "No matches" chip → matched against the licence source.
    main.querySelectorAll('[data-qa="workflow-events-key-source-match-noMatch"]').forEach(chip => {
      const t = chip.querySelector('span') || chip;
      if (!/^No match(es)?$/i.test(t.textContent.trim())) return;
      setText(t, SOURCES[0]);
      greenT(chip);
    });
    [...main.querySelectorAll('p')].filter(p => /could not be verified against the workflow check/.test(p.textContent)).forEach(hide);

    // 6. Risk → Low risk.
    main.querySelectorAll('[data-qa="workflow-events-key-applicant-workflow-risk-wrapper"]').forEach(w => {
      const [dot, label] = w.children;
      if (!label || label.textContent.trim() === 'Low risk') return;
      setText(label, 'Low risk');
      setCls(label, cls(label).replace(/!?text-[a-z-]+-\d+|text-danger|text-warning/g, '') + ' !text-tertiary-green-600');
      if (dot) setCls(dot, cls(dot).replace(/bg-[a-z-]+-\d+/, 'bg-tertiary-green-500'));
    });

    // 7. "Send a link to retry" banner and the "updated automatically" note.
    leaf(main, 'p,div,span,h1,h2,h3,h4', ['Send a link to this customer to retry document and biometrics check'])
      .forEach(h => hide(h.closest('[class*="bg-tertiary-yellow"]') || h.parentElement));
    [...main.querySelectorAll('p,div,span')].filter(e => e.children.length === 0 && /^Result updated automatically/.test(e.textContent.trim())).forEach(hide);
  };

  const fixEntityPage = doc => {
    const main = doc.querySelector('main');
    if (!main) return;
    const shown = main.innerText.split('\n').map(s => s.trim()).filter(Boolean)[1] || '';
    const byName = TARGETS.has(shown.toUpperCase());
    const passRunName = PASS_RUNS[shown];
    if (!byName && !passRunName && !FIX_ONLY.has(shown.toUpperCase())) { undo(); return; }

    // The card's name and licence number, wherever they show (run, OCR pop-up, profile).
    fixNames(doc, main);
    fixFields(doc, doc.body); // includes pop-ups, which render outside <main>

    // The workflow list on the left: the onboarding run's chip shows Passed whichever run is open.
    if (passRunName) {
      doc.querySelectorAll(`[data-qa="workflow-tab-${passRunName}"] span`).forEach(s => {
        if (s.children.length === 0 && FAIL_WORDS.includes(s.textContent.trim())) { s.textContent = 'Passed'; green(s.parentElement); }
      });
    }
    const runOnScreen = main.querySelector('[data-qa="workflow-events-key-applicant-workflow-workflowName"]')?.textContent.trim();
    if (byName || (runOnScreen && runOnScreen === passRunName)) passRun(main);
    else undo();
  };

  // Entities list: rows for these entities show the fixed name, Passed, and no issue tags.
  const fixList = doc => {
    doc.querySelectorAll('[role="row"], tr').forEach(row => {
      const passRow = leaf(row, 'div,span,p,a', Object.keys(PASS_RUNS))[0];
      if (!passRow && !leaf(row, 'div,span,p,a', [...TARGETS])[0]) return;
      fixNames(doc, row);
      leaf(row, 'span,div', FAIL_WORDS.concat(['Needs attention'])).forEach(s => { s.textContent = 'Passed'; green(s.parentElement); green(s); });
      leaf(row, 'span,div', ['KYC', 'Risk', 'AML', 'Fraud', 'IDV', 'Document', 'Biometrics']).forEach(t => { (t.parentElement || t).style.display = 'none'; });
    });
  };

  return doc => {
    const p = doc.defaultView.location.pathname;
    if (/\/entities\/individual\/[0-9a-f-]{36}/.test(p)) fixEntityPage(doc);
    else if (/\/app\/entities/.test(p)) fixList(doc);
  };
})();
