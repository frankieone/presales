/* Level 3 "Bring the UK online" (LOCAL ONLY). Included in the shell by build.js.
   ukBranch(win, say) edits the open DEMO-AUS-Onboarding-Simple in Workflow Builder, on screen and at a watchable pace:
   a Branch on the customer's country before the identity check, a UK path with a UK identity check (Experian), an
   Australian path with today's identity check (Testbed, Two Plus), and the old shared identity check removed.
   Nothing is saved: reloading Workflow Builder puts the workflow back. say(text) shows a caption for each step. */
const UK_BRANCH = {
  // The customer's details aren't in the workflow's data until an Entity Lookup step runs; the branch then reads the
  // residential address country from its output (same pattern as DEMO-GLB-Basic1V-OnePlus on this account).
  lookup: { type: 'Entity Lookup', name: 'Customer details' },
  countryPath: lookupId => `tasks.${lookupId}.stepResult.summary.addresses.RESIDENTIAL.country`,
  branch: { type: 'Branch', name: 'Customer country' },
  ukPath: 'United Kingdom',
  uk: { type: 'KYC', name: 'UK identity check', provider: 'Run an Experian KYC Check v2', ruleset: 'One Plus (one_plus)' },
  au: { type: 'KYC', name: 'Australian identity check', provider: 'Run a Testbed KYC Check', ruleset: 'Two Plus (two_plus)' },
};
const ukBranch = async (win, say = () => {}) => {
  const document = win.document;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const PACE = 650; // pause between visible actions, so the audience can follow
  const setText = (input, v) => {
    Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set.call(input, v);
    input.dispatchEvent(new win.Event('input', { bubbles: true }));
  };
  const type = async (input, v) => { input.focus(); for (let k = 1; k <= v.length; k++) { setText(input, v.slice(0, k)); await wait(28); } };
  const dlg = () => $$('[role=dialog]').pop();
  const opts = () => $$('[role=option]');
  const first = o => o.innerText.trim().split('\n')[0].trim();
  const escape = () => document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const pickAuto = async (input, text) => {
    input.focus(); input.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true })); await wait(300);
    const find = () => opts().find(o => first(o) === text) || opts().find(o => first(o).startsWith(text));
    let o = find();
    if (!o) { input.parentElement.querySelector('button[aria-label=Open]')?.click(); await wait(300); o = find(); }
    if (!o) throw new Error(`Couldn't find "${text}"`);
    o.click(); await wait(300);
  };
  const pickSelect = async (el, text) => {
    el.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, button: 0 })); await wait(350);
    const o = opts().find(o => o.innerText.includes(text));
    if (!o) throw new Error(`Couldn't find "${text}"`);
    o.click(); await wait(350);
  };
  const taskIds = () => $$('.react-flow__node-taskNode, .react-flow__node-branchNode').map(n => n.dataset.id);
  const findId = re => taskIds().find(id => re.test(id));
  const add = async (addPrefix, spec) => {
    const plus = $$('.react-flow__node-addNode').find(n => n.dataset.id.startsWith(addPrefix))?.querySelector('.add-node');
    if (!plus) throw new Error(`Couldn't find where to add "${spec.name}"`);
    plus.click(); await wait(PACE);
    await pickAuto(dlg().querySelector('input[role=combobox]'), spec.type); await wait(PACE / 2);
    if (spec.provider) await pickSelect(dlg().querySelector('div[role=combobox]'), spec.provider);
    if (spec.ruleset) { const ac = $$('input[role=combobox]', dlg()); await pickAuto(ac[ac.length - 1], spec.ruleset); }
    await type(dlg().querySelector('input[name=name]'), spec.name); await wait(PACE / 2);
    $$('button', dlg()).find(b => /Add Task/.test(b.innerText)).click(); await wait(900);
    escape(); await wait(300);
  };
  const select = async id => {
    const n = document.querySelector(`.react-flow__node[data-id="${win.CSS.escape(id)}"]`);
    const t = n.querySelector('.task-node-wrapper') || n.firstElementChild || n;
    t.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true })); t.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true })); t.click();
    await wait(800);
  };
  // In the branch's panel: open the edit dialog for the row labelled `label`.
  const editBranchRow = async label => {
    const panel = document.querySelector('.node-config-container');
    const el = [...panel.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === label);
    let row = el; for (let k = 0; k < 5 && row && row.querySelectorAll('button').length < 1; k++) row = row.parentElement;
    row.querySelectorAll('button')[0].click(); await wait(PACE);
  };

  if (findId(/^step_entity_lookup/)) { say('The UK branch is already on this workflow. Reload Workflow Builder to start again.'); return; }
  const log = findId(/^log_/), kyc = findId(/^step_kyc/);
  if (!log || !kyc) throw new Error('This isn\'t the workflow the UK scenario expects');

  say('Look up the customer\'s details, so the workflow can see where they live');
  await add(`add-${log}-${kyc}`, UK_BRANCH.lookup);
  const lookup = findId(/^step_entity_lookup/);
  if (!lookup) throw new Error('The Entity Lookup step didn\'t add');

  say('Add a branch on the customer\'s country, before the identity check');
  await add(`add-${lookup}-${kyc}`, UK_BRANCH.branch);
  const br = findId(/^branch_customer_country/) || findId(/^branch_(?!risk)/);

  say('UK customers: their home address is in the UK (GBR)');
  await select(br);
  await editBranchRow('Branch 2');
  const d = dlg();
  const byPh = ph => [...d.querySelectorAll('input')].find(i => (i.placeholder || '').startsWith(ph));
  await type(byPh('e.g., approved'), UK_BRANCH.ukPath); await wait(PACE / 3);
  await type(byPh('e.g. data.status'), UK_BRANCH.countryPath(lookup)); await wait(PACE / 3);
  await type(byPh('Value'), 'GBR'); await wait(PACE / 2);
  $$('button', d).find(b => b.innerText.trim() === 'Save').click(); await wait(PACE);

  say('Everyone else, as today: Australia');
  await editBranchRow('Else');
  const e = dlg();
  const nameIn = [...e.querySelectorAll('input')].find(i => (i.placeholder || '').startsWith('e.g., approved'));
  setText(nameIn, ''); await type(nameIn, 'Australia'); await wait(PACE / 2);
  $$('button', e).find(b => b.innerText.trim() === 'Save').click(); await wait(PACE);
  escape(); await wait(300);

  say('UK customers are checked against UK data sources (Experian)');
  await add(`add-${br}-join-add-${br}-branch-1`, UK_BRANCH.uk);

  say('Everyone else keeps today\'s Australian identity check');
  await add(`add-${br}-join-add-${br}-branch-0`, UK_BRANCH.au);

  say('The old shared identity check comes out');
  await select(kyc);
  $$('button').find(b => /Delete step/.test(b.innerText))?.click(); await wait(500);
  $$('[role=dialog] button').find(b => b.innerText.trim() === 'Delete')?.click(); await wait(800);
  escape(); await wait(300);

  document.querySelector('.react-flow__controls-fitview')?.click();
  say('Done: UK customers get UK data, Australians keep theirs. Nothing saved yet.');
};
