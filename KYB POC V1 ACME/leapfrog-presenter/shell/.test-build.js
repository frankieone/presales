(() => {
const KEY = '__lfShell';
if (window.top[KEY]) { window.top[KEY].off(); return; }
if (window !== window.top) return;
const lfFixes = (() => {
const PASS_RUNS = {};
const FIX_ONLY = new Set(['DIANE NICHOLSON']);
const NAME_FIX = { 'DIANE PASSALL': 'DIANE PASSALL NICHOLSON' };
const MIDDLE_NAME = 'PASSALL';
const stripSurname = v => v.replace(/^NICHOLSON\s+/, '');
const FIELD_FIX = {
'Document Number': '11111111', 'Licence Number': '11111111',
'Family Name': 'NICHOLSON', 'Residential Address': stripSurname, 'Address Line1': stripSurname,
};
const SOURCES = ['Australian Gov ID - Drivers Licence', 'Australian Credit Bureau'];
const TARGETS = new Set(Object.keys(NAME_FIX).concat(Object.values(NAME_FIX)));
const TICK = 'M12 2C6.5 2 2 6.5 2 12S6.5 22 12 22 22 17.5 22 12 17.5 2 12 2M10 17L5 12L6.41 10.59L10 14.17L17.59 6.58L19 8L10 17Z';
const FAIL_WORDS = ['Failed', 'Manually failed', 'Fail'];
const BAD = /tertiary-(red|yellow)-(\d+)/g;
const cls = el => (typeof el.className === 'string' ? el.className : '');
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
const undo = () => {
for (const m of mods.reverse()) if (m.el.isConnected && m.read(m.el) === m.value) m.write(m.el, m.old);
mods = [];
};
const passChip = span => { setText(span, 'Passed'); greenT(span.parentElement); };
const passRun = main => {
main.querySelectorAll('svg[data-name="mdiCloseCircle"], svg[data-name="mdiAlertCircle"]').forEach(svg => {
const wrap = svg.parentElement;
if (!/tertiary-(red|yellow)-/.test(cls(wrap))) return;
if (svg.closest('[data-qa="workflow-events-key-source-match-container"]')) return; // keep "No Match" rows (address) red
track(svg, rIcon, wIcon, 'mdiCheckCircle|' + TICK);
setCls(wrap, cls(wrap).replace(BAD, 'tertiary-green-600'));
});
leaf(main, 'span', FAIL_WORDS).forEach(s => { if (!s.closest('[data-qa^="workflow-tab-"]')) passChip(s); });
main.querySelectorAll('div.rounded-1\\.5.flex.flex-col.border').forEach(card => {
if (!/border-tertiary-(red|yellow)-/.test(cls(card))) return;
setCls(card, cls(card).replace(/border-tertiary-(red|yellow)-\d+/, 'border-tertiary-grey-200'));
card.querySelectorAll('p').forEach(p => { if (/tertiary-red-/.test(cls(p))) hide(p); });
});
main.querySelectorAll('button').forEach(b => { if (b.textContent.trim() === 'Resolve') hide(b.closest('a') || b); });
main.querySelectorAll('[data-qa="workflow-events-key-label-and-sources-label"]').forEach(label => {
if (!['Full Name', 'Date of Birth'].includes(label.textContent.trim())) return;
const box = label.closest('.grid')?.querySelector('[data-qa="workflow-events-key-source-match-container"]');
if (!box || box.querySelector('[data-lf-src]')) return;
track(box, rHtml, wHtml, `<span data-lf-src class="inline-flex shrink-0 items-center rounded-[6px] px-[10px] py-[3px] text-xs font-semibold bg-tertiary-green-100 text-tertiary-green-600">${SOURCES.length}</span>
<div class="flex flex-col gap-1 py-[3px]">${SOURCES.map(s => `<div class="flex items-center gap-1">${tickSvg('0.75rem')}<span class="text-tertiary-grey-500 text-xs font-medium">${s}</span></div>`).join('')}</div>`);
});
main.querySelectorAll('[data-qa="workflow-events-key-source-match-noMatch"]').forEach(chip => {
const t = chip.querySelector('span') || chip;
if (!/^No match(es)?$/i.test(t.textContent.trim())) return;
setText(t, SOURCES[0]);
greenT(chip);
});
[...main.querySelectorAll('p')].filter(p => /could not be verified against the workflow check/.test(p.textContent)).forEach(hide);
main.querySelectorAll('[data-qa="workflow-events-key-applicant-workflow-risk-wrapper"]').forEach(w => {
const [dot, label] = w.children;
if (!label || label.textContent.trim() === 'Low risk') return;
setText(label, 'Low risk');
setCls(label, cls(label).replace(/!?text-[a-z-]+-\d+|text-danger|text-warning/g, '') + ' !text-tertiary-green-600');
if (dot) setCls(dot, cls(dot).replace(/bg-[a-z-]+-\d+/, 'bg-tertiary-green-500'));
});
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
fixNames(doc, main);
fixFields(doc, doc.body); // includes pop-ups, which render outside <main>
if (passRunName) {
doc.querySelectorAll(`[data-qa="workflow-tab-${passRunName}"] span`).forEach(s => {
if (s.children.length === 0 && FAIL_WORDS.includes(s.textContent.trim())) { s.textContent = 'Passed'; green(s.parentElement); }
});
}
const runOnScreen = main.querySelector('[data-qa="workflow-events-key-applicant-workflow-workflowName"]')?.textContent.trim();
if (byName || (runOnScreen && runOnScreen === passRunName)) passRun(main);
else undo();
};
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
const runPresenter = win => {
const window = win, document = win.document;
const getComputedStyle = win.getComputedStyle.bind(win), requestAnimationFrame = win.requestAnimationFrame.bind(win);
const alert = win.alert.bind(win), CSS = win.CSS, Event = win.Event, MouseEvent = win.MouseEvent, KeyboardEvent = win.KeyboardEvent;
const MutationObserver = win.MutationObserver, HTMLInputElement = win.HTMLInputElement, DOMMatrixReadOnly = win.DOMMatrixReadOnly;
(async () => {
const ID = 'lf-presenter';
if (window.__lfPresenter) { window.__lfPresenter.exit(); return; }
if (window.__lfBusy) return;
const VENDOR_LOGOS = {
daon: 'data:image/png;base64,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',
incode: 'data:image/png;base64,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',
onfido: 'data:image/png;base64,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',
dvs: 'data:image/png;base64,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',
equifax: 'data:image/png;base64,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', // recoloured: red wordmark on white
experian: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAI0AAAAwCAMAAAAb1Ak8AAAASFBMVEX////+///+/v7+/f79/f78/f78/P34+vzx8vfk6/LV2+nFxtyMpsilfrNXf7E9Z6YoWZghU5QbTpGLM4jSHX0tQYsQRowHP4dYuVPWAAAErElEQVR42u1Y6XLjIAzGBGyucm0H3v9N95OwHefYTtppJ5md6kccJI5PQpctxC89TIpJvgYYefV8MllHtLyEZVRITNE+3zpKuAEm5YDB09H4FU2KYnoxNPIE+rXNHTRSGO+9ewKKE5O6QCNO70TmacElhU15i6lp/k40Uj66zeLfmLxEiEemgPQ3P8M28vT2Z6U3SjL74d95U8oYox+YdxL2z05GrPVSTXRtsJf7DjBK2JyzeyChnoQ7opGjQOhvreJAU1v7GppJr63F6SL7yXmeNWNUWuvtCRtqrYSCcC//GgO1/sUKDCfYpjAaFq5S3kZvu95HA9HivDPiUhW9qXnTfOxcfZyxe8k0rK30dFi+PeV0ues1GimWkFpvObrLo60PwS/gaUqKFLHWO2/w662wkFmer8TseTDW4I/HssXRVAgNhCydEMqUW8eu8j4aXHHqvbfWe/VnOEqEAlZLXswy9NqDmG1uPRkReg++YkWhuk9tABZjoNTMstBb9wY8J2bhMwlbDbgkW3t2kYZpV/w6pkzqLULpUHrb4QBMry3nVsHTOrVarIit4FeEVnB+rrV2QBWuQogR4SVZxrhaW0qFIRxmlVxqwVRhS82p54xR1OpeviF1WmC+y9B8ZFAoXEsL1oZa04JRKUDcCqAtdCJMZnyqNRs1A2lyxhcSkqzWiDKDkwlN7D0661JtkdHUik2hVT14xbzlYqqUuceV7WDh4YykZGV2qhsCKIktZ9YfdzoxYC/8MBi4dCAhDULbFY2yLphdCHux4mOhvtv8wRfiSgXW1sOFY20B6dRgn0AQSJ9KpmOgSWqlCWngEU30ELOscE+7osFexoWYN9s0rxdlc71AQ9mCs4AWHj53psiTJjEnum9QqeDhBcdkVmhms7U4SSTxSBrDGuvElg1jm5FjVjTwYiBBMJQdDXjmCs0hqQBNPNNQ54AGPgc0mLZe1IpG3KABnmQZzcjFw28wF5wYd79x99BwFffDXcndr2jiWzCj8kFXBB4ChS9y3NRyc1PoAdQy3G3a0eDcGp3Z/eYumpN443LtxAka9mzFsixSOKvWKWcvRuqygtwGwck+MWLq1ot9DF6NZXJHQwFuD178IRoPNLiqnqj9XEJLy9oikXOPCKdMJujI7i3dlR4xlb1xI8KXLcIbLHeLZs0T5TE0nOfgOiEiI8dlLSN79uOkhvYAu0mwcuMTKcNR9mOf9PCMilFLuNYDGsopc+xAnjsGSW+8j9BwDeB4avHcaE1bZaCEv0Q8cV8KT2xDZvcZf7PnyuC5MtTItwhDDzTcUUjLsugyLQSPq4Upe2K7QUNLYZkYnDi+xEyjatpR7VDuJL1ToNYP/Y9Vc6HC6KgVpqrpxFohvVlluGpH1XTwpJjdeO712XAqPkl+n5u3LCQ/6CjOMkKjDjK1teX//gKiPvO5hDo/qa+XnJsorYcQvZReo/jf3dbW7mjub0imuU+TO4+e8rJTH22esdZSn/U4cZmNP/Begd7ifcs7n0FTys+gGc78/iY+8y1gQeb9gRerA5oX+M72VTSPv9T+F7Y5iRf4OPuFmPpJonxjjRCv9OlavgocSsmvAuaXLugvD9djVyyS9BUAAAAASUVORK5CYII=', // mark + wordmark (the source file is the mark only)
complyadvantage: 'data:image/png;base64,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',
refinitiv: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMYAAAAwCAMAAAB9jvVrAAAASFBMVEX////+/////v/+/v/+/v79/f78/P36+/75+vv39/jw8PPX2OG8weSmq9GIiYxnaoI9Uv9LS0sfL64EHv8ACf8YGBgEBAQAAAArdbveAAAFNUlEQVR42u2aaXfrKAyG6RhsFoPj05r8/386rwQYL1mc3s4c557qS2LC9lgSkmiF+JX/UBrVHZHm9039ykGLEsK6/ojYM2N0QvSXzwNy6YHcnBrj64B8nh/jL9EG7fKpOEB8nB7jgIu/AYYXQr0wTJkiWqdxrVkINUldn6mPwnMr8w95kKCvYtGm9HIaLVMPmTq0efG2jr+B8W2RJ9JG15lvJiNSnsqouqNjoFw3ZAnBa5gCZglDFYdedtEQ0ODw3Bv8YDw1SAUrVvjqDdRpfe1UR3nLnb1teTZHS7e8VHB6ZQXfwcAM/pplmkYshpYwXauQibpFw+jTc6BUwI4YRt+00AN+s9iPGyJ38stZJmycOo/Ys8NnUBiCFxHQ1MNhfgYjThD6CDRhxYjXqS8YMbVkjJgwhtQigRG2GCNNGtPkI7oTxgAMGjSgpzTC8Fep/9SoCGOKEwwqhGGiORVhRKzLQiaDbY9zQ/AuPWeMGImIMWIcGAPDR8A7T+PzSO8sdyYMzR20kK3kiXgXjzAadVuaFUZ+5bzMSCYPbYy+nd1HkhmkbfMBLeozvViyM0xD2kgYQ8LgCfw8MmuBMHKjhLeMGCzFj2ijYJAWyDsShthitHXUCmMCPPa0w5C3MXAYWFYcaTlM5DQ/jnGtGNYYy9GuYLjcoDcYIwwDo9othtFWpxfvtKZhCYPOdCw5usXrUA8xlLXmhljT3TOqihF6lC7O0SGUMAbvqMXwGb3EGLIvbDE0T142KmeMlg8xXpI/cVzL+xhNI7pHZdPHEiP44uIuHbjTyELnf8KIU26QW4zgBjwZdRQDVlWOiMBaaaV4jOH87Qy3JuoJI6ajEVv12bjyeTuQcSSMHDWc2rp4oJeKeHAUI/lEpEAy8CnXqkdRvKEg+0lVEuRe2ZQxSozqS/ibplkbZq2NVu4w0naOYnDwJ3+iaUYEfiUfJiMNnAPl4OdzjGkchnFKR3g6cGFmJCvfSA17bbSsDn8cgwN5DCppUSjxBANfcj24K5uaZuPieEF0CrYlbph7cUPvtCHZSMY5ij/BQPQWNI70R7/JZ6khuzlzXPicyeI6kSkKBtkO+VuvlV5ioDTQBcPcx9DUML2CgSUGVskm9t3E+IC+TLIruLUyHcfwTu3ihjdG9JSUuJxTLcKfKtrQiWmPMZ8KBzFgR/0YR8p5vDiAgZfeic5fPgFycZ0o9wi7ZITTWBy4k5/DoNph5DB1E6Mfp+MYLaX+YIj7EH4vijfsH6wPdyO659QQOWprsWTKETg1LJWCt3JOBSvGIjWkc0FbuGtKSrYYcYFBqSEwlJSS+/NP7SEM5IFkV19sVwKVX/HutTby2ypRvAqluGzFD7SB0hpkVRvXx9qQpGDWXg8jVceqP9XNfr7w7aU2MgZrgdSMzzhXHBmjamMTxUkbuHdA9hSvq0R9pw0UF5FSw4SBA/46GDrODxaxzdLPm7VdKS42EeUkHUhUGFjBn7P0MCqUnaEvR6MS8zMVrIF2jI1Zz0UwFbGpKFEMzDNQkd+ClKYnbcjUa/DiFQxV/RxrKiVOI/KlK4VF/KB8/10xKH7Y2a7E+oJHzTdeLZUFkj+rtOWCbLFkjoqrmzNVr9t0vUJTpWe5kJN1itz/hQueEj+Kn59IIa/dU0EBeo4fTfe2GBQ/fI0f6j0xUvyodvVP86YY6/ghunNjfN3HgD40xY8vcCDwNqfFcKnSvveqET/g5yTeCqFO+wdl49K9x50X/VG69HQB8sb/q6A68Sv/67++NE/0QaI+/iLsfwEBaK1026mFfgAAAABJRU5ErkJggg==',
acuris: 'data:image/png;base64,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',
superchoice: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAOoAAAAwCAMAAAAo7xY1AAAASFBMVEX///////7+/////v7+/v7+/v3+/f39/f78/f37+/z19vfl6urK1dayv8uRr6WInbJQmU1ElT1rhqBGiFdAY4UoUXgNPGoAKlyBmqZpAAAKcUlEQVR42u1ai7LjqA50HDK87QyFnf//09stgWM7yZmt3bNVu7OXqpkTEwy0JNSSyDD8v/1L22jYxsvvj9TctJnxd4f5BDgC7n8G6peKNdZ5bc5+s0j61G1iY3+xwC8HvOIUZD5qCwLX/baKNSGmPKHlnGL4Aqb15vBkv20L1ru/Z+Kt3W74LyagvGvDpxTR91Gv1gdt/ts132ZuOI3/dgMOETB/Ptt9yjG8Pa7W0tDzPM8F/3IEMX3TebUe/4XEqWcsT9jY15cGNthfDXjRKVR6QAqsd1nNjUe846BAS13WdV1qmVP0gxm+gZ1GbjxNpUorkCKgp3nin882kOY5+T++xC3m6edru+dohhMInqU0E+eDjWhnMfXhKZOxeW/5M8LCjjZmaHPmOBahi8PUkTNDfoC7rHVOw5BrzYHvnEMdvMa+kJeaCdUMw4u8T89yTPP95zuod+r1doLqsR8BuTa8dQ40NfNmjXHr7R+2HvN8QftG52KuYig5Z8E8R5uXJQcKZzS7ucz2f6AsCFWkdxw0nkR0wzl9q1PVazgIx5rRcD9AStkXfnqsNQWzo1joh5/Jj846pzC6d7Een8bROC89/Ou0WcuZK7x/hFeKAnuOAlWp9jk/H7gG54tZDJ3LOfdhkPZAEDgfPz9BFaxPvWLfJpXl8QDQzFYWgF3EhL9yqTddqwv5euur70bhYJRmjNJ+5PqoKddFxL0z//Pn6w97mEm0+/oC1rTwSD8/NjqFHVQ7WFEqDij4wIc0E3dJbuCjZ5pw8/xICeMvLCymBJq+yZIGMnYapHjZhONYK6NCmJeD0NK8Llm0SmO4DYqAUwwXrHXbe35OfvX+x37Q8ENYug9CkBS+QkrXdHkKCVCdQk1NF3haoeEIR5iT+EoPtmAQQtKQ/2HodKe6gbB1pAhlxG1syak8arxaNTzvx5BKyTMUHWCkMv1VICnT4VlEAEmK1mU9DrqJXp280wY1J+njW+fbuec+JSxwewfV0ujgo2Tfs3jMoI5igVvOPGtlmjEaHgxnUPSF7ddV2lLYw7GgZ3ZWDC1h2IVIAceQDrYRUJFDiSnIdAufA/wMyUbgK0lhkFMO0mcykW26Dun+Dulm1XecnjdQoSY9QpAeDDQXuKcipwp2+CAQMe26PLQp1qCHu/eEIcsgGbUAwDyMG1TuLYBLlnmuSj9Ca4EnWlwiYXE7NQ9X8p929kEypg0iFTJ4eGO/QLrxz32C7Dpnylkt4oDLxCMYfJN/fQtV9beSlNBjXCrU8aI9a0kG762tiQ7MTquwOKh94RcwG9APbMnQd2GqxGdxYjzM4D8xpCSmNAezDSocRPNjnPTOKU0pPLunCLYZO9nAAysGEW07DB+hEuE8zUW0Nkd9tarFSk+WuZS6uCszPNnBclVMzE1H+K15XeEMcXjhAgI8Ioy/JKo9K0sJR8mnPogv0dVBfPRQr1DvB6TA7Vvgo44ORrjuYiXuw3+AurJPviWckqbuvD3P9uNRUpZBQl3QUsnDsCdCUK9svXERocEuSvPSAijSgKlEDBrVdywzBs2NoSIJjCEOoL4GSkC6d1UT9bYl6lY8wPPArbSc+NGAZRmuT2Az3wNiYRJquubc5JE4xcKvdlARl7jcCMjLriERHujW5A1Cba9qTDwhVahE3gfJ6T1AvTefK0h3+O8nqPRE4gM33UKsn9wSdmBJvzzftahyM5k2K1RR/SIqSC9QZafkVVBPcB6uptBFZYMnBkYSchDqJFaKZh2Nls44tyIDtcxpj1AnAXg/IT1BFWEHpcu6dKzTJ6gUKN6Nc4NKMyjSqnzNsWqhAjXv3dK4QUU86xGREir+ZSSxhuUBwMDKlQLDeUXCYBgfWrp5Mpg2WFI9Q4VHBUREgiefPJ2gtoOyQ0tg76FWugTrjEKt3SdLE09VFKrpOsJ52+oQI+OqrEfNiAELncBvM7lg/DHBmhWqDGJcZJ2SdS2t1adW031/RKcpntOcM9QbQujLhWYptkLnukLaHao5QUXG4cbwBirAVtXqdnqB2XSohmlI7ig2qPD7aVCoOEgd6vqE6gVq3bQ6a6Tm9mRDxxsTkZ6hun1yI1UCpRhEmZHu+MFIR6Ei6TwbMDTWtFoEKq2QkaGEbeK7qCf6rmWdVfxSRzHENpc3WrWmaXXea9V0qJ5QZ7iD1BqDnSOvSo3lJc25Twg9O1QjB2TRuAWpq7HcILXaoCKvjGe3hNOzuSUBFjTgD9HZ/NQqKYmBYU9GDbc8n7TKcC8jtoCpCMOrW+JfVBGkFKRuqSRYnRRZWaeySpN7e4Vi85lmmcZtiRMmE1t81PzkrbUbcEVghRiNEdFGNvOBbMQDByUFWCcDgAYV6WZEuE8O1zKwqPkVKj0wxAIIEjgVgaqM5LzkWlkGpW6FDFxp3Nfx4vdqbF74GE/4J1QwgZcYmME6HA44tj7dEnRobZIAv0dLxxBC4gZs3dNLwqNpCCFQPbAAGm2ZFjxeJV6uPYnrUIVXA4ZAqzd+3ng1X+SctvO7zJxHNNN4dbhdfpXETXF8JnF4dxTyX+nNs/CrEmuRcKJMCHrWdR8YiiaUPaPYsWQ9U2nRUhUJKVSJXNOlpzVFgqGjVlMsa21lMwmEtmiphUfi3DCoz4MlJdEQqP6r1Jy+athz6jBqwUWjYCVWgBC/I7FTD+V7uP9oxILFxzBVhc8A5MHAPKmkxBsZHulFYlf17cB9O2gVHT4zkOcBZDJT4jkGlpg3iH3INBIneoY+LLh8KKL1zPxYeLNSRutx4UMjevgAyXcknliEauspiXuIbKOq+tElRLfErwAV5SbR5CJZhAT/JK+8blAT8wFx1EIlkrwEJ7KIc+MXlc8g6XOhE9NZ7HCVkouPH9V6lyLs4dpC017V3iohsNApA2N2wujURSuvcsvSeGDgVCnlpb1YUmd7xoOj0IvMwnRukdyE5Z2nAc+SaLfUVEFcJF+9SCc6qsDHoU1tnkXzVdurS+GTCYv5msG8lLw1UqpagJAc3beqPPga35LSNIRIqVVHSFlbkKUlmCBlEhZctMYG940sbNoKMrxdQLwcbUvUSZGG6cY0bxUXwwEX3dLWyXX6IKn9m7Z3lJfe6xU6Da91ZHXHssesjlz4ftBtxeZVLlGhBu4ixR9SQpbqlk8dHqz2dCthJCxJ7ethfHM/5VTWraKkm7FSWuudWMW2QVopearKjVKLeElbgZR1tvHrW6RD3+4irUGNwpPm5U1//fp+yv7qCsu/ub45dpJnT0OoBxfPRkzjdZ+ukbzfP7hWu24LaItbuN96TR+9yYVBjIQLzxqn8z2zaTVx65/FJicjbZec7492Nwyd4/AyaIdfD2y/cpRrxyyBy+3PXanRfDat/g23pH/5XrPdJPMyGVbuvrzSslZvCnYXT3IPJc9OoGpxhYo7XE8hpZR7i353M77+QsC5r393gJWcPd9YnTtfrsV6ZiZqv0opns7lKvni7U9KTWr4DJuETK35J/9u6a/flPImqPPBP+8HLs7tfpnl3O2vATZ+d83/j1Wq+c1/odWQ6o/RvgHrKBeeZhj+Iz9XHIfhv4L1Xwr1f3huK0dHuS2vAAAAAElFTkSuQmCC',
sumsub: 'data:image/png;base64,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',
idverse: 'data:image/png;base64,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',
aec: 'data:image/png;base64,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',
};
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
const POINTS = {
blocklist: [0, 'Not on any list'],
fraud: [0, 'Email is 3,000 days old (8 years)'],
idv: [10, 'ID issued in New Zealand'],
kyc: [0, 'Verified in 2 sources'],
aml: [15, 'Family member of a local PEP'],
};
const BANDS = [[61, 'High', 'Fail', '#dc2626'], [31, 'Medium', 'Review', '#d97706'], [0, 'Low', 'Pass', '#16a34a']];
const TRAFFIC = { green: '#16a34a', amber: '#d97706', red: '#dc2626' };
const CONTEXT = {
attrs: [['Product', 'Credit card'], ['Source of funds', 'Salary'], ['Channel', 'Mobile app']],
points: 15, why: 'Credit card application', plain: 'Everyday account',
};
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
const UBOS = [
{ first: 'Diane', last: 'Nicholson', role: 'Beneficial owner', flag: 'PEP match', level: 'Medium' }, // rolls the business up to medium
{ first: 'Jane', last: 'Chopper', role: 'Beneficial owner' },
{ first: 'Sarah', last: 'Spencer', role: 'Beneficial owner' },
{ first: 'Michael', last: 'Booth', role: 'Booth Family Trust beneficiary', via: 'Beneficiary · via the trust', trust: true },
];
const KYB_LEVEL = UBOS.some(p => p.level === 'Medium') ? 'Medium' : 'Low'; // the business, after the roll-up
const KYB_SETUP = { trust: { type: 'Trust Analysis', name: 'Trust deed analysis', docId: 'trust-deed' } };
const KYB_CONTEXT = { title: 'BUSINESS', attrs: [['Name', 'Booth Corporation'], ['ABN', '89 060 748 156'], ['Product', 'Business account']] };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
if (!$('.react-flow')) { alert('Open a workflow in Workflow Builder first.'); return; }
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
const KYB = $$('.react-flow__node').some(n => /^step_organizationdatafetch/.test(n.dataset.id || ''));
let TRACK = null;
try { TRACK = window.top.__lfShellTrack || null; } catch (e) { /* not framed */ }
let inShell = false;
try { inShell = !!window.top.__lfShell; } catch (e) { /* not framed */ }
const FUTURE = !inShell || !!(TRACK && TRACK.future === true);
const SPLIT = !FUTURE && (!TRACK || !Array.isArray(TRACK.stops) || TRACK.stops.includes('kyc-future'));
const ORDER = TRACK && Array.isArray(TRACK.stops) ? TRACK.stops : ['kyc-intro', 'kyb-intro'];
const before = (a, b) => inShell && ORDER.includes(a) && ORDER.includes(b) && ORDER.indexOf(a) < ORDER.indexOf(b);
const FROM_KYB = !KYB && before('kyb-intro', 'kyc-intro'); // the KYC intro, after the KYB one
const AFTER_KYC = KYB && before('kyc-intro', 'kyb-intro'); // the KYB intro, after the KYC one
const KYB_NEXT = !KYB && before('kyc-intro', 'kyb-intro'); // the KYC intro, with the KYB one still to come
const CAP = KYB ? KYB_CAPTIONS : CAPTIONS;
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
const logId = stepIds.find(id => typeOf(nodeEl(id)) === 'log');
const flowIds = stepIds.filter(id => id !== logId);
if (logId && stops[0]?.type === 'log') stops.splice(1, 0, { kind: 'workflow' });
const scored = flowIds.map(id => ({ id, t: typeOf(nodeEl(id)) })).filter(x => POINTS[x.t]);
const total = scored.reduce((sum, x) => sum + POINTS[x.t][0], 0);
const band = BANDS.find(b => total >= b[0]);
const totalCC = total + CONTEXT.points;
const bandCC = BANDS.find(b => totalCC >= b[0]);
if (KYB) {
const kycStop = stops.find(s => s.type === 'ubokyc');
const loopId = $$('.react-flow__node-loopNode')[0]?.dataset.id;
if (kycStop && loopId) kycStop.ids.push(loopId);
if (!AFTER_KYC) stops.push({ kind: 'handoff' });
} else {
const riskStop = stops.findIndex(s => s.kind === 'step' && s.type === 'risk');
if (riskStop >= 0 && scored.length) stops.splice(riskStop + 1, 0, { kind: 'score' }, { kind: 'context' });
const ctxStop = stops.findIndex(x => x.kind === 'context');
if (FROM_KYB && ctxStop >= 0) stops.splice(ctxStop + 1, 0, { kind: 'business' });
const outcomeStop = stops.findIndex(s => s.kind === 'step' && s.type === 'decision');
stops.splice(outcomeStop >= 0 ? outcomeStop : stops.length, 0, { kind: 'risk' });
const branchStop = stops.findIndex(s => s.kind === 'step' && s.type === 'branch');
stops.splice(branchStop >= 0 ? branchStop + 1 : stops.length, 0, { kind: 'whatif' });
stops.push({ kind: 'audit' });
if (idOfType('idv') || idOfType('kyc')) stops.push({ kind: 'switch' });
if (FUTURE || SPLIT) stops.push({ kind: 'bridge', q: 1, noMeter: true }, { kind: 'bridge', q: 1 }, { kind: 'bridge', q: 2 }, { kind: 'bridge', q: 3 }, { kind: 'bridge', q: 3, sim: true });
}
const uboStop = stops.findIndex(s => s.type === 'ubos');
const trustStop = stops.findIndex(s => s.type === 'trust');
let timers = [];
const clearFx = () => {
timers.forEach(clearTimeout); timers = [];
$$('.react-flow__node.lf-cur, .react-flow__node.lf-sweep').forEach(n => n.classList.remove('lf-cur', 'lf-sweep'));
overlay.innerHTML = '';
};
const highlight = ids => ids.forEach(id => nodeEl(id)?.classList.add('lf-cur'));
const endCta = () => `<div class="lf-cta">${KYB_NEXT ? 'Next: it works the same for businesses' : 'Next: a customer who’s been through it'} →</div>`;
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
let dataInOrig = null;
const labelDataIn = () => {
const want = KYB ? 'Business name + registration number' : FROM_KYB ? 'Diane Nicholson' : '';
const n = logId && nodeEl(logId), sub = n && n.querySelector('.task-node-subtitle');
if (!want || !sub) return;
if (dataInOrig === null) dataInOrig = sub.textContent;
if (sub.textContent !== want) sub.textContent = want;
n.classList.add('lf-sub-on');
};
let contextBox = null;
const drawContext = () => {
contextBox = null;
if (!logId || KYB) return; // KYB: what the business sends is a line inside the Data in node instead
if (!KYB) { const last = stops.findIndex(x => x.kind === 'context'); if (last >= 0 && i > last) return; }
const a = visBox(logId);
if (!a) return;
const s = stops[i];
const active = !s || (s.kind === 'step' && s.type === 'log') || s.kind === 'workflow' || s.kind === 'context';
const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
const CX = KYB ? KYB_CONTEXT : { title: 'Your custom risk attributes', attrs: CONTEXT.attrs, faint: true };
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
const drawUbos = () => {
if (!KYB || uboStop < 0) return;
const s = stops[i], phase = s && s.kind === 'step' ? s.type : s?.kind;
const early = i < uboStop;
if (early && (trustStop < 0 || i < trustStop)) return;
const people = early ? UBOS.filter(p => p.trust) : UBOS.filter(p => p.trust).concat(UBOS.filter(p => !p.trust));
const src = visBox(idOfType(early ? 'trust' : 'ubos'));
if (!src) return;
const live = ['trust', 'ubos', 'ubokyc', 'rollup', 'handoff'].includes(phase);
const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
const cv = $('.workflow-editor-container').getBoundingClientRect();
const srcScale = nodeEl(idOfType(early ? 'trust' : 'ubos'))?.classList.contains('lf-cur') ? 1.34 : 1.22;
const baseW = src.width / srcScale, colRight = (src.left + src.right) / 2 + baseW * 1.34 / 2;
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
const sx = side > 0 ? src.right + 4 : src.left - 4, ex = side > 0 ? x - 2 : x + cw + 2, mx = (sx + ex) / 2;
if (!into && !(trust && joining)) g.append(svgEl('path', { d: `M ${sx} ${src.top + src.height / 2} H ${mx} V ${cy} H ${ex}`, stroke: col, 'stroke-width': 2, fill: 'none', 'stroke-dasharray': phase === 'ubos' || phase === 'trust' ? '6 6' : '', class: phase === 'ubos' || phase === 'trust' ? 'lf-draw' : '' }));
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
if (into) g.append(svgEl('path', { d: `M ${x} ${cy} H ${busX}`, stroke: warn ? TRAFFIC.amber : TRAFFIC.green, 'stroke-width': 2.5, fill: 'none', 'stroke-linecap': 'round' }));
overlay.append(g);
});
const tIdx = people.findIndex(p => p.trust), tb = visBox(idOfType('trust'));
if (joining && tIdx >= 0 && tb) {
const top = y0 + tIdx * (ch + gap), cy = top + ch / 2;
const sx = tb.right + 4, ty = tb.top + tb.height / 2, head = 8, half = 4.5;
const g = svgEl('g', { class: 'lf-pop', style: `animation-delay:${phase === 'ubos' ? 0.2 : 0}s` });
let d, tip, label;
if (ty < top - head - 10) {
const lx = x + Math.min(cw * 0.3, ch * 1.1);
d = `M ${sx} ${ty} H ${lx} V ${top - head}`;
tip = `${lx},${top - 1} ${lx - half},${top - head} ${lx + half},${top - head}`;
label = { x: sx + 8, y: ty - 6 };
} else {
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
const iy = into.top + into.height / 2, tip = into.right + 2, head = 12;
const yTop = Math.min(y0 + ch / 2, iy), yBot = Math.max(y0 + totalH - ch / 2, iy);
overlay.append(
svgEl('path', { d: `M ${busX} ${yTop} V ${yBot}`, stroke: TRAFFIC.green, 'stroke-width': 2.5, fill: 'none', 'stroke-linecap': 'round' }),
svgEl('path', { d: `M ${busX} ${iy} H ${tip + head - 1}`, stroke: TRAFFIC.green, 'stroke-width': 2.5, fill: 'none' }),
svgEl('polygon', { points: `${tip},${iy} ${tip + head},${iy - 6.5} ${tip + head},${iy + 6.5}`, fill: TRAFFIC.green }),
);
}
};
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
let businessAt = 0;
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
const paintTraffic = () => {
const colourOf = t => /^LOW$/i.test(t) ? TRAFFIC.green : /^MEDIUM$/i.test(t) ? TRAFFIC.amber : /HIGH|UNACCEPTABLE/i.test(t) ? TRAFFIC.red : null;
$$('.react-flow__edgelabel-renderer *').forEach(e => {
if (e.children.length) return;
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
else drawSwitch(idv, 'incode', 'daon', s.sim ? 0 : 0.8);
};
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
let i = -1;
const firstBridge = stops.findIndex(x => x.kind === 'bridge');
let lo = -1, hi = SPLIT && firstBridge >= 0 ? firstBridge - 1 : stops.length - 1;
const bar = () => `<div class="lf-steps">${stops.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div><div class="lf-help">← → step · O overview · P card · Esc exit</div>`;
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
meter.classList.add('q2', 'q3', 'sim');
meterBottom = meter.offsetTop + meter.offsetHeight;
meter.classList.remove('q2', 'q3', 'sim');
requestAnimationFrame(() => meter.classList.add('on'));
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
const hasMeter = x => !!meterKey(x);
if (hasMeter(s) !== hasMeter(prev)) timers.push(setTimeout(fit, 30));
if (!s) {
document.body.classList.remove('lf-focus');
panel.innerHTML = KYB
? `<div class="lf-kicker">${AFTER_KYC ? 'It works the same for businesses' : 'FrankieOne'}</div><div class="lf-title">How business onboarding works</div><div class="lf-sub">One workflow: the business, the people behind it, and the decision.</div>`
: `<div class="lf-kicker">FrankieOne</div><div class="lf-title">How onboarding works</div><div class="lf-sub">One workflow, from the moment your data arrives to the decision.</div>`;
} else if (s.kind === 'step') {
document.body.classList.add('lf-focus');
highlight(KYB && s.type === 'decision' ? s.ids.filter(id => id.includes('_review')).concat(s.ids.length && !s.ids.some(id => id.includes('_review')) ? s.ids : []) : s.ids);
const [title, sub] = CAP[s.type] || [s.name, ''];
const nodeLabel = s.type === 'decision' ? 'Pass · Review · Fail' : s.outcomes ? `${s.name} → Pass · Review · Fail` : s.name;
const n = stops.slice(0, i + 1).filter(x => x.kind === 'step').length;
const kicker = s.type === 'log' ? 'Before the workflow' : `Step ${n - (logId ? 1 : 0)} of ${stepCount - (logId ? 1 : 0)}`;
const dot = c => `<i class="lf-dot" style="background:${c}"></i>`;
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
const fitTo = () => {
const rf = $('.react-flow'), vpEl = $('.react-flow__viewport'), zEl = $('.react-flow__renderer');
if (!rf || !vpEl) return;
const R = rf.getBoundingClientRect();
const mtx = new DOMMatrixReadOnly(getComputedStyle(vpEl).transform === 'none' ? undefined : getComputedStyle(vpEl).transform);
const [tx, ty, k0] = [mtx.e, mtx.f, mtx.a || 1];
const boxes = $$('.react-flow__node-taskNode, .react-flow__node-branchNode').map(n => {
const r = (n.querySelector('.task-node-container') || n).getBoundingClientRect();
return r.width ? { x: (r.left - R.left - tx) / k0, y: (r.top - R.top - ty) / k0, w: r.width / k0, h: r.height / k0 } : null;
}).filter(Boolean);
if (!boxes.length || !R.width) return;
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
let shell = null;
try { shell = window.top.__lfShell; } catch (err) { /* not framed */ }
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
const segment = name => {
if (!SPLIT || firstBridge < 0) return;
if (name === 'future') { lo = firstBridge; hi = stops.length - 1; if (i < lo) { i = lo; render(); } }
else { lo = -1; hi = firstBridge - 1; if (i > hi) { i = hi; render(); } }
};
window.__lfPresenter = { exit, refit: () => fit(), segment }; // refit: the shell calls it after preparing this intro out of sight
const xy = id => {
const m = (nodeEl(id)?.style.transform || '').match(/translate\(([-\d.]+)px, ([-\d.]+)px/);
return m ? [+m[1], +m[2]] : [0, 0];
};
const [sx, sy] = xy('$_start'), [fx, fy] = xy('$_finish');
if (Math.abs(fx - sx) > Math.abs(fy - sy)) { $$('button').find(b => /Switch view/.test(b.innerText))?.click(); await wait(500); }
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
};
let dianeId = '';
const DIANE = () => `/entities/individual/${dianeId}/workflow-events`;
const DIANE_AUDIT = () => `/entities/individual/${dianeId}/audit-report`;
let boothId = '';
const BOOTH = page => () => `/entities/organization/${boothId}/${page}`;
const runOnCard = name => doc => {
const label = [...doc.querySelectorAll('main *')].find(e => e.children.length === 0 && e.textContent.trim() === name);
let n = label;
for (let k = 0; k < 6 && n && !n.querySelector?.('button'); k++) n = n.parentElement;
const b = n && [...n.querySelectorAll('button')].find(x => x.innerText.trim() === 'Run workflow');
return b || [...doc.querySelectorAll('main button')].find(x => x.innerText.trim() === 'Run a new workflow');
};
const riskChip = doc => [...doc.querySelectorAll('main span, main div, main p')].find(e => e.children.length === 0 && /^(Low|Medium|High|Unacceptable) risk$/.test(e.textContent.trim()));
const entityReady = doc => { const m = doc.querySelector('main'); return m && !/Entity ID -/.test(m.innerText) && /Entity ID \S/.test(m.innerText); };
const KYB_WORKFLOW = 'DEMO-AUS-KYB-Simple';
const INTRO_WORKFLOW = 'DEMO-AUS-Onboarding-Simple';
const Q = s => doc => doc.querySelector(s);
const LEAF = text => doc => [...doc.querySelectorAll('body *')].find(e => e.children.length === 0 && e.textContent.trim() === text);
const T = (text, sel = 'button,a,[role="tab"],[role="radio"]') => doc =>
[...doc.querySelectorAll(sel)].find(e => e.innerText.trim() === text);
const ALL_STOPS = [
{ id: 'kyc-intro', ch: 'Intro', title: 'How FrankieOne works', intro: INTRO_WORKFLOW,
note: 'Opening script. → steps through the workflow. After the last slide, → moves on.' },
{ id: 'kyb-intro', ch: 'Intro', title: 'Onboarding a business', intro: KYB_WORKFLOW,
note: 'KYB: the business, its owners, and the decision. Each owner goes through the individual workflow you\'ve just shown. After the last slide, → moves on.' },
{ id: 'kyc-future', ch: 'Intro', title: 'Where FrankieOne is heading', intro: INTRO_WORKFLOW, segment: 'future',
note: 'Back on the individual workflow: balance, alerts, and simulating a fix. After the last one, → moves on.' },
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
side: { meter: [50, 'Balanced?', '#64748b'], q: 1,
kicker: 'Back to the first question',
title: 'How is onboarding performing?',
body: 'Every check and every decision lands in one place. So you can see whether onboarding is easy for good customers and hard on fraud, across all of them, not just one.',
points: ['Pass rate, straight through and with manual review', 'How it\'s moving, week to week', 'Why customers are failing', 'AI Highlights: what\'s changed, in plain words'] } },
{ id: 'iran-trend', ch: 'Level 3 · Improve', title: 'A new risk pattern', path: '/app/dashboard', overlay: 'iranTrend',
note: 'Illustrative card, labelled as such. Don\'t name a country. → then change the risk policy.',
side: { meter: [82, 'Too open: risky applicants getting through', '#dc2626'], q: 2,
kicker: 'A clue in the data',
title: 'A new risk pattern',
body: 'Applicants from sanctioned countries, mostly on driver\'s licences, up from 3 to 23 in four weeks. The risk policy scores them higher, but doesn\'t stop them outright.',
points: ['Spotted in days, not at the next audit', 'Acted on today, not next quarter'] } },
{ id: 'iran-policy', ch: 'Level 3 · Improve', title: 'Stop onboarding from sanctioned countries', path: '/entities/individual/risk',
ring: T('Edit risk'),
note: 'Click Edit risk (ringed) → Geographic Risk → set sanctioned countries to the highest level (it fails outright). Reset changes afterwards; don\'t publish.',
side: { meter: [50, 'Balanced', '#16a34a'], q: 2,
kicker: 'Act on it',
title: 'Change the risk policy',
body: 'Set sanctioned countries to the highest risk level, and from now on those applicants fail outright. The policy is yours to change: no ticket, no release.',
points: ['Geographic risk, by country', 'Applies to every new applicant from the moment it\'s published'] } },
{ id: 'src-trend', ch: 'Level 3 · Improve', title: 'Why customers are failing', path: '/app/dashboard', overlay: 'failReasons',
note: 'The card is from the FrankieOne API, dated on the card (refresh: node shell/fail-reasons.mjs, then node build.js). Analytics is behind it.',
side: { meter: [18, 'Too strict: good customers failing', '#d97706'], q: 1,
kicker: 'Another clue',
title: 'Why are customers failing?',
body: 'The pass rate has dropped, and the biggest reason is KYC, NOT_FOUND: the customer couldn\'t be found in the data source. Usually that means the source can\'t check the ID they gave.',
points: ['Pass rate: this week against last', 'Top failure reason: KYC, NOT_FOUND'] } },
{ id: 'src-switch', ch: 'Level 3 · Improve', title: 'Switch the data source', path: '/experimental/workflows', reload: true, editor: true,
click: LEAF('DEMO-AUS-Onboarding-Simple'), ring: Q('.react-flow__node[data-id^="step_kyc"]'),
fake: ['equifax', 'before'],
note: 'The pill under Identity check shows Experian. Press Switch to Equifax in the panel: it flicks to Equifax. On screen only; in the product it\'s the Provider Name dropdown. Don\'t save.',
side: { meter: [18, 'Too strict', '#d97706'], q: 3,
kicker: 'Fix it in the workflow',
title: 'Switch the data source',
body: 'Swap Experian for Equifax on the identity check, a source that covers more of your customers\' IDs. One change on the step; your systems keep sending exactly the same API call.',
points: ['No code, no release', 'Every other step stays as it is'],
button: { label: '⇄ Switch to Equifax', done: '✓ Switched to Equifax', fake: 'equifax' } } },
{ id: 'src-simulate', ch: 'Level 3 · Improve', title: 'Simulate the change', ring: T('Simulate'), fake: ['equifax', 'after'],
note: 'Click Simulate (ringed) → Simulate run. Press again: review, then fail. These are sample runs: call them test customers.',
side: { meter: [18, 'Too strict', '#d97706'], q: 3,
kicker: 'Test it first',
title: 'Simulate before it goes live',
body: 'Run test customers through the draft and watch the path each one takes, before anything reaches a real applicant.',
points: ['Pass, review and fail, side by side', 'Nothing goes live until you publish'] } },
{ id: 'src-result', ch: 'Level 3 · Improve', title: 'Before and after', fake: ['equifax', 'after'],
note: 'Illustrative changes, labelled. Close: publish it, same API, no code.',
side: { meter: [50, 'Balanced', '#16a34a'], q: 3,
kicker: 'Simulated · illustrative',
title: 'Same customers, Equifax instead of Experian',
body: 'The not-found failures mostly disappear. More customers pass straight through, and your team reviews fewer. Then you publish it.',
result: true } },
{ id: 'orch-open', ch: 'Level 3 · Improve', title: 'Talk to the AI', path: '/experimental/workflows', reload: true,
ring: T('Orchestrate workflow'),
note: 'Click Orchestrate workflow (ringed).',
side: { q: 3,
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
side: { q: 3,
kicker: 'Build it by asking',
title: 'Monitored from day one',
body: 'Monitoring is the last step of onboarding, so every business is watched from go-live. Then it writes the implementation plan. It stays a draft until you test it and publish.',
points: ['Changes of control re-run the ownership check', 'A plan, with the decisions written down'] } },
];
const TRACK = window.__lfShellTrack;
const byId = Object.fromEntries(ALL_STOPS.map(s => [s.id, s]));
const picked = TRACK && Array.isArray(TRACK.stops) ? TRACK.stops.map(id => byId[id]).filter(Boolean) : [];
const STOPS = picked.length ? picked : ALL_STOPS;
const makeFrame = src => {
const f = document.createElement('iframe');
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
const show = f => {
frame = f;
[mainFrame, kybFrame].forEach(x => { if (x) x.style.zIndex = x === f ? '2147483641' : '2147483639'; });
try { fwin().focus(); } catch (e) { /* ignore */ }
hook();
};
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
display:none;flex-direction:column;justify-content:center;padding:5vh 2.2vw 90px;box-sizing:border-box;overflow:auto;
font:16px/1.45 system-ui,-apple-system,sans-serif;color:#0f172a;box-shadow:-12px 0 30px rgba(15,23,42,.06)}
#lf-side .k{font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#2f5bea;font-weight:700;margin-bottom:10px}
#lf-side h2{font-size:clamp(26px,2.4vw,38px);line-height:1.12;margin:0 0 22px;font-weight:800}
#lf-side .say{font-size:clamp(16px,1.25vw,20px);color:#334155;margin:0 0 20px}
#lf-side{transform:translateX(0);animation:lf-side-in .35s ease}
@keyframes lf-side-in{from{transform:translateX(100%)}to{transform:none}}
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
#lf-side .q{display:flex;gap:10px;align-items:center;font-size:14px;font-weight:600;color:#1e3a8a;background:#eff6ff;border-radius:999px;padding:6px 14px 6px 6px;margin:0 0 18px;align-self:flex-start}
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
const ins = document.createElement('div');
ins.id = 'lf-ins';
const side = document.createElement('div');
side.id = 'lf-side';
document.body.append(ready, wait, ring, note, bar, ins, side);
let meterAt = 50; // where the balance meter's needle was last, so it slides from there
const setSide = sd => {
if (!sd) { side.style.display = 'none'; mainFrame.style.width = '100vw'; return; }
mainFrame.style.width = 'calc(100vw - min(28vw, 440px))';
const result = sd.result ? `<div class="res">${SOURCE.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join('')}</div>` : '';
const QUESTIONS = ['Is my onboarding getting the balance right?', 'Will I know when it stops working?', 'Will I know the change will work, and can I make it quickly?'];
side.innerHTML = `${sd.q ? `<div class="q"><i>${sd.q}</i>${QUESTIONS[sd.q - 1]}</div>` : ''}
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
const fakeTag = document.createElement('div');
fakeTag.id = 'lf-fake';
document.body.append(fakeTag);
let fake = null; // { key, state: 'before' | 'after' }
const kycNode = doc => doc?.querySelector('.react-flow__node[data-id^="step_kyc"]');
const VENDOR_LOGOS = {
daon: 'data:image/png;base64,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',
incode: 'data:image/png;base64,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',
onfido: 'data:image/png;base64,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',
dvs: 'data:image/png;base64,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',
equifax: 'data:image/png;base64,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', // recoloured: red wordmark on white
experian: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAI0AAAAwCAMAAAAb1Ak8AAAASFBMVEX////+///+/v7+/f79/f78/f78/P34+vzx8vfk6/LV2+nFxtyMpsilfrNXf7E9Z6YoWZghU5QbTpGLM4jSHX0tQYsQRowHP4dYuVPWAAAErElEQVR42u1Y6XLjIAzGBGyucm0H3v9N95OwHefYTtppJ5md6kccJI5PQpctxC89TIpJvgYYefV8MllHtLyEZVRITNE+3zpKuAEm5YDB09H4FU2KYnoxNPIE+rXNHTRSGO+9ewKKE5O6QCNO70TmacElhU15i6lp/k40Uj66zeLfmLxEiEemgPQ3P8M28vT2Z6U3SjL74d95U8oYox+YdxL2z05GrPVSTXRtsJf7DjBK2JyzeyChnoQ7opGjQOhvreJAU1v7GppJr63F6SL7yXmeNWNUWuvtCRtqrYSCcC//GgO1/sUKDCfYpjAaFq5S3kZvu95HA9HivDPiUhW9qXnTfOxcfZyxe8k0rK30dFi+PeV0ues1GimWkFpvObrLo60PwS/gaUqKFLHWO2/w662wkFmer8TseTDW4I/HssXRVAgNhCydEMqUW8eu8j4aXHHqvbfWe/VnOEqEAlZLXswy9NqDmG1uPRkReg++YkWhuk9tABZjoNTMstBb9wY8J2bhMwlbDbgkW3t2kYZpV/w6pkzqLULpUHrb4QBMry3nVsHTOrVarIit4FeEVnB+rrV2QBWuQogR4SVZxrhaW0qFIRxmlVxqwVRhS82p54xR1OpeviF1WmC+y9B8ZFAoXEsL1oZa04JRKUDcCqAtdCJMZnyqNRs1A2lyxhcSkqzWiDKDkwlN7D0661JtkdHUik2hVT14xbzlYqqUuceV7WDh4YykZGV2qhsCKIktZ9YfdzoxYC/8MBi4dCAhDULbFY2yLphdCHux4mOhvtv8wRfiSgXW1sOFY20B6dRgn0AQSJ9KpmOgSWqlCWngEU30ELOscE+7osFexoWYN9s0rxdlc71AQ9mCs4AWHj53psiTJjEnum9QqeDhBcdkVmhms7U4SSTxSBrDGuvElg1jm5FjVjTwYiBBMJQdDXjmCs0hqQBNPNNQ54AGPgc0mLZe1IpG3KABnmQZzcjFw28wF5wYd79x99BwFffDXcndr2jiWzCj8kFXBB4ChS9y3NRyc1PoAdQy3G3a0eDcGp3Z/eYumpN443LtxAka9mzFsixSOKvWKWcvRuqygtwGwck+MWLq1ot9DF6NZXJHQwFuD178IRoPNLiqnqj9XEJLy9oikXOPCKdMJujI7i3dlR4xlb1xI8KXLcIbLHeLZs0T5TE0nOfgOiEiI8dlLSN79uOkhvYAu0mwcuMTKcNR9mOf9PCMilFLuNYDGsopc+xAnjsGSW+8j9BwDeB4avHcaE1bZaCEv0Q8cV8KT2xDZvcZf7PnyuC5MtTItwhDDzTcUUjLsugyLQSPq4Upe2K7QUNLYZkYnDi+xEyjatpR7VDuJL1ToNYP/Y9Vc6HC6KgVpqrpxFohvVlluGpH1XTwpJjdeO712XAqPkl+n5u3LCQ/6CjOMkKjDjK1teX//gKiPvO5hDo/qa+XnJsorYcQvZReo/jf3dbW7mjub0imuU+TO4+e8rJTH22esdZSn/U4cZmNP/Begd7ifcs7n0FTys+gGc78/iY+8y1gQeb9gRerA5oX+M72VTSPv9T+F7Y5iRf4OPuFmPpJonxjjRCv9OlavgocSsmvAuaXLugvD9djVyyS9BUAAAAASUVORK5CYII=', // mark + wordmark (the source file is the mark only)
complyadvantage: 'data:image/png;base64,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',
refinitiv: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMYAAAAwCAMAAAB9jvVrAAAASFBMVEX////+/////v/+/v/+/v79/f78/P36+/75+vv39/jw8PPX2OG8weSmq9GIiYxnaoI9Uv9LS0sfL64EHv8ACf8YGBgEBAQAAAArdbveAAAFNUlEQVR42u2aaXfrKAyG6RhsFoPj05r8/386rwQYL1mc3s4c557qS2LC9lgSkmiF+JX/UBrVHZHm9039ykGLEsK6/ojYM2N0QvSXzwNy6YHcnBrj64B8nh/jL9EG7fKpOEB8nB7jgIu/AYYXQr0wTJkiWqdxrVkINUldn6mPwnMr8w95kKCvYtGm9HIaLVMPmTq0efG2jr+B8W2RJ9JG15lvJiNSnsqouqNjoFw3ZAnBa5gCZglDFYdedtEQ0ODw3Bv8YDw1SAUrVvjqDdRpfe1UR3nLnb1teTZHS7e8VHB6ZQXfwcAM/pplmkYshpYwXauQibpFw+jTc6BUwI4YRt+00AN+s9iPGyJ38stZJmycOo/Ys8NnUBiCFxHQ1MNhfgYjThD6CDRhxYjXqS8YMbVkjJgwhtQigRG2GCNNGtPkI7oTxgAMGjSgpzTC8Fep/9SoCGOKEwwqhGGiORVhRKzLQiaDbY9zQ/AuPWeMGImIMWIcGAPDR8A7T+PzSO8sdyYMzR20kK3kiXgXjzAadVuaFUZ+5bzMSCYPbYy+nd1HkhmkbfMBLeozvViyM0xD2kgYQ8LgCfw8MmuBMHKjhLeMGCzFj2ijYJAWyDsShthitHXUCmMCPPa0w5C3MXAYWFYcaTlM5DQ/jnGtGNYYy9GuYLjcoDcYIwwDo9othtFWpxfvtKZhCYPOdCw5usXrUA8xlLXmhljT3TOqihF6lC7O0SGUMAbvqMXwGb3EGLIvbDE0T142KmeMlg8xXpI/cVzL+xhNI7pHZdPHEiP44uIuHbjTyELnf8KIU26QW4zgBjwZdRQDVlWOiMBaaaV4jOH87Qy3JuoJI6ajEVv12bjyeTuQcSSMHDWc2rp4oJeKeHAUI/lEpEAy8CnXqkdRvKEg+0lVEuRe2ZQxSozqS/ibplkbZq2NVu4w0naOYnDwJ3+iaUYEfiUfJiMNnAPl4OdzjGkchnFKR3g6cGFmJCvfSA17bbSsDn8cgwN5DCppUSjxBANfcj24K5uaZuPieEF0CrYlbph7cUPvtCHZSMY5ij/BQPQWNI70R7/JZ6khuzlzXPicyeI6kSkKBtkO+VuvlV5ioDTQBcPcx9DUML2CgSUGVskm9t3E+IC+TLIruLUyHcfwTu3ihjdG9JSUuJxTLcKfKtrQiWmPMZ8KBzFgR/0YR8p5vDiAgZfeic5fPgFycZ0o9wi7ZITTWBy4k5/DoNph5DB1E6Mfp+MYLaX+YIj7EH4vijfsH6wPdyO659QQOWprsWTKETg1LJWCt3JOBSvGIjWkc0FbuGtKSrYYcYFBqSEwlJSS+/NP7SEM5IFkV19sVwKVX/HutTby2ypRvAqluGzFD7SB0hpkVRvXx9qQpGDWXg8jVceqP9XNfr7w7aU2MgZrgdSMzzhXHBmjamMTxUkbuHdA9hSvq0R9pw0UF5FSw4SBA/46GDrODxaxzdLPm7VdKS42EeUkHUhUGFjBn7P0MCqUnaEvR6MS8zMVrIF2jI1Zz0UwFbGpKFEMzDNQkd+ClKYnbcjUa/DiFQxV/RxrKiVOI/KlK4VF/KB8/10xKH7Y2a7E+oJHzTdeLZUFkj+rtOWCbLFkjoqrmzNVr9t0vUJTpWe5kJN1itz/hQueEj+Kn59IIa/dU0EBeo4fTfe2GBQ/fI0f6j0xUvyodvVP86YY6/ghunNjfN3HgD40xY8vcCDwNqfFcKnSvveqET/g5yTeCqFO+wdl49K9x50X/VG69HQB8sb/q6A68Sv/67++NE/0QaI+/iLsfwEBaK1026mFfgAAAABJRU5ErkJggg==',
acuris: 'data:image/png;base64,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',
superchoice: 'data:image/png;base64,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',
sumsub: 'data:image/png;base64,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',
idverse: 'data:image/png;base64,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',
aec: 'data:image/png;base64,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',
};
const logo = (k, word = '') => `<span class="lg"><img src="${VENDOR_LOGOS[k]}" alt="">${word ? `<em>${word}</em>` : ''}</span>`;
const FAKES = {
equifax: { badge: { before: 'EXPERIAN', after: 'EQUIFAX' },
html: `<small><span class="b4">Provider</span><span class="af">✓ Switched</span></small>
<div class="win"><div class="reel">${logo('experian')}${logo('equifax')}</div></div>` },
};
const setFake = (key, state) => { fake = { key, state }; };
const fakeTick = setInterval(() => {
const node = fake && kycNode(fdoc());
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
const clearFake = () => {
fake = null; fakeTag.style.display = 'none'; fakeTag.dataset.k = '';
try { const n = kycNode(fdoc()); const box = n && (n.querySelector('.task-node-container') || n); if (box) box.style.boxShadow = ''; } catch (e) { /* ignore */ }
};
const FAIL_REASONS = {
"asOf": "2026-11-27T06:20:44.208Z",
"runs": 187,
"failedRuns": 68,
"rows": [
[
"Not found in the data source",
"KYC, NOT_FOUND",
63
],
[
"Name didn't match",
"KYC, NO_NAME_MATCH",
63
],
[
"Date of birth didn't match",
"KYC, NO_DOB_MATCH",
63
],
[
"Government ID didn't match",
"KYC, NO_GOVID_MATCH",
62
],
[
"Address didn't match",
"KYC, NO_ADDRESS_MATCH",
31
],
[
"ID details incomplete",
"BAD_DATA, BAD_DATA_ID",
14
],
[
"Risk score too high",
"RISK, RISK_THRESHOLD_HIGH",
13
],
[
"Document looked tampered with",
"DOCUMENT, VISUAL_AUTHENTICITY",
6
]
]
};
const IRAN = {
rows: [['Driver\'s licence', 24, true], ['Passport', 9], ['National ID card', 3], ['Other', 1]],
weeks: [['3 wks ago', 2], ['2 wks ago', 3], ['Last wk', 9], ['This wk', 23]],
};
const SOURCE = [['Passed straight through', '+17 points'], ['KYC not-found failures', '−75%'], ['Sent to review', '−11 points']];
const showInsight = kind => {
if (kind === 'failReasons') {
const F = FAIL_REASONS, max = Math.max(...F.rows.map(r => r[2]));
const asOf = new Date(F.asOf).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
const [topLabel, topCode, topN] = F.rows[0];
ins.innerHTML = `<div class="card"><span class="tag">From the FrankieOne API · ${asOf}</span>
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
ins.innerHTML = `<div class="card"><span class="tag">Example insight · illustrative data</span>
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
const here = (pathNow().match(/\/entities\/organization\/([0-9a-f-]{36})/) || [])[1];
if (here) { boothId = here; return; }
await open('/app/entities');
boothId = await waitFor(() => orgOnList(fdoc(), 'BOOTH CORPORATION PTY LTD'), 20000) || '';
if (!boothId) alert('Couldn\'t find BOOTH CORPORATION PTY LTD. Create it at "Onboard a business", or run the demo reset.');
};
let i = Math.min(+(window.__lfShellStart || 0), STOPS.length - 1), token = 0, ringTarget = null; // __lfShellStart: testing only
const draw = () => {
const s = STOPS[i];
bar.querySelector('.ch').textContent = s.ch;
bar.querySelector('.ti').textContent = s.title;
bar.querySelector('.ct').textContent = `${i + 1} / ${STOPS.length}`;
note.textContent = (s.note || '') + ' · built 27 Nov, 19:54'; // the build time, so a stale bookmark is easy to spot
};
const go = async () => {
const my = ++token;
const s = STOPS[i];
ins.style.display = 'none';
curtainDown(); // a stop left part-way (key pressed while loading) mustn't leave the curtain up
if (s.fake) setFake(s.fake[0], s.fake[1]); else clearFake();
if (s.intro || !s.side || s.path) closeSide();
draw();
ringTarget = null;
if (s.intro) {
bar.classList.add('off');
const hasKyb = STOPS.some(x => x.intro === KYB_WORKFLOW);
const frameFor = wf => wf === KYB_WORKFLOW ? kybFrame : mainFrame;
if (hasKyb && !kybFrame) kybFrame = makeFrame('');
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
try { fwin(f).__lfPresenter?.segment?.(s.segment || 'main'); } catch (e) { /* ignore */ }
try { fwin(f).__lfPresenter?.refit?.(); } catch (e) { /* ignore */ }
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
const ringTick = setInterval(() => {
const el = ringTarget;
if (!el || !el.isConnected) { ring.style.display = 'none'; return; }
const r = el.getBoundingClientRect();
if (!r.width) { ring.style.display = 'none'; return; }
let hit = null;
try { hit = fdoc().elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); } catch (e) { /* ignore */ }
if (!hit || !(hit === el || el.contains(hit) || hit.contains(el))) { ring.style.display = 'none'; return; }
Object.assign(ring.style, { display: 'block', left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
}, 120);
const dbg = { hooks: 0, keys: [] }; // diagnostics, read with window.__lfShell.dbg
const onKey = e => {
dbg.keys.push(e.key + '@' + (e.view === window ? 'top' : 'frame') + ':' + (e.defaultPrevented ? 'prevented' : 'ok'));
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
if (!fwin().__lfPresenter || fwin().__lfBusy) { e.preventDefault(); return; }
if (e.view === window) {
e.preventDefault();
const d = fdoc();
(d.activeElement || d.body).dispatchEvent(new (fwin().KeyboardEvent)('keydown', { key: k, bubbles: true, cancelable: true }));
return;
}
}
if (k === 'ArrowRight' || k === 'PageDown') next();
else if (k === 'ArrowLeft' || k === 'PageUp') prev();
else if (k === 'n' || k === 'N') note.classList.toggle('off');
else if (k === 'h' || k === 'H') bar.classList.toggle('off');
else return;
e.preventDefault();
};
window.addEventListener('keydown', onKey);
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
if (!doc.__lfNavShut) {
const shut = doc.querySelector('[data-qa="navbar-collapse-menu-cta"]');
if (shut) { doc.__lfNavShut = true; shut.click(); }
}
} finally { busy = false; }
};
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
