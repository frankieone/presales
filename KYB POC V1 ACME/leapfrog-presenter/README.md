# Leapfrog presenter mode

A one-click bookmark that turns the Workflow Builder page into a clean presentation view.
It is **cosmetic only**: it changes how the page looks in your browser, saves nothing, and
reloading the page puts everything back.

**What it does**

- Hides the portal chrome: the top bar, left nav, experimental-feature banner, minimap,
  zoom controls, "+" add buttons and the green "unsaved change" outlines.
- Puts the whole workflow (vertical layout) on the left half of the screen, zoomed to the real steps.
- Makes the steps readable: larger boxes and 22px names, no icons (except on Pass / Review / Fail),
  no grey type line, no TESTBED badges, and larger HIGH / LOW / MEDIUM labels.
- Shows a large, readable card on the right for the step you're talking about, with a progress bar.
- Highlights the current step on the canvas and fades the rest.
- Right after the Risk assessment step, a **How the score adds up** stop: points badges pop up beside each check
  (for example "+10 · ID issued in New Zealand") and the total appears on Risk assessment ("= 25 · LOW"). The card lists the same tally.
  The example points live in the `POINTS` block at the top of `presenter.js`. Change them and run `node build.js`;
  the total, the level and the later Risk slide all update to match (bands: 0 Low, 31 Medium, 61 High, 81 Unacceptable).
- A dashed **Your custom risk attributes** box under "Data in via API", with an arrow up into it. The examples
  (Product: Credit card, Source of funds: Salary, Channel: Mobile app) are faint on purpose: talk to the heading and use
  your own examples. Edit them in the `CONTEXT` block.
- Straight after the score, **Same customer, applying for a credit card**: a "+15 · Credit card application" badge pops
  in under the Context node and the total turns amber (= 40 · Medium). The card compares Everyday account (25 · Low)
  with Credit card (40 · Medium). Points come from `CONTEXT.points`.
- Traffic lights throughout: the LOW / MEDIUM / HIGH branch labels are green / amber / red, the Pass / Review / Fail
  nodes are tinted to match, and the score, result and Outcome slides use green / amber / red dots.
- Straight after **Branch on risk**, the **What if** slide: "Only risky customers did the face match and liveness check?" A green "If low risk" step comes off the side of the fraud check and goes straight to Identity check, skipping the ID step.
- Just before the Outcome step, **The result** slide: "When the workflow completes, you get three things", as a side-by-side table: Everyday account 25 · Low · Pass against Credit card 40 · Medium · Review.
- After the walkthrough, three talk-track slides that match the opening script:
  1. **Audit:** "Exactly these steps. Every time." The whole workflow lights up step by step, top to bottom.
  2. **Switch providers in minutes** ("A new threat?"): on the canvas, a provider pill comes out of the right of the
     face match step showing Incode, flicks up to Daon and turns green ("✓ Switched"); then the Identity step's pill
     flicks from DVS to Equifax. The panel lists the two changes and "Your API call doesn't change: no code, no release,
     no development work." Providers and timing: `SWITCHES` in `presenter.js`. Preview: `localhost:8765/switch`.
  3. **Three questions**, revealed one press at a time, with a balance meter at the top of the canvas
     (the workflow re-fits underneath it):
     - Q1 "Is my onboarding getting the balance right?": first press shows only the question; the next press
       brings in the meter, settling in the green "Balanced" zone.
     - Q2 "Will I know when it stops working?": the needle slides into the red, a red **FrankieOne alert** appears
       ("Fraud has found a way through the Face Match, Liveness & Document Check"), and that step pulses red with a callout.
     - Q3 "Will I know the change will work, and can I make it quickly?": a **Proposed: switch to an alternate biometric
       vendor for stronger deepfake detection** row appears with a **▶ Simulate** button, and the step turns green.
     - Next press, or click Simulate: the button presses in, "Simulating…", the **After recalibration** meter appears
       with a shimmer, then its needle slides back to "Back in balance" and the button becomes "✓ Simulated".
     The meter ends just say "Too strict" and "Too open". Callouts sit on whichever side of the step has more room.

- The outcomes sit left to right in risk order: Low → Pass, Medium → Review, High or unacceptable → Fail. The canvas's
  own branch lines and labels are hidden (they can't follow the moved nodes) and drawn again as traffic-light connectors.

&nbsp;

## Demo tracks (configure page)

**Hosted for the sales team:** https://leapfrog-demo-builder.internal.frankie.one (FrankieOne Google sign-in), from the
private repo `frankieone/internal-leapfrog-demo-builder` (cloned next to this repo), which serves `content/configure.html`
at `/`. To publish a new build: `node shell/sync-app.mjs` (rebuilds and copies the page into the app repo), then commit
it there on a branch and open a PR; merging deploys it. Use the GitHub account with frankieone org access
(`gh auth switch -u alitiastpierre-cmyk`).


Different customers see different things. Open `shell/configure.html` in Chrome, pick a starting point
(Full story, KYC only, Compliance, Intro only), adjust it, name it, and drag the button to your bookmarks bar.
Each bookmark remembers its own track, so keep one per kind of customer.

- **Intro**: the KYC intro, the KYB intro (after the KYC one by default), and *Where FrankieOne is heading* (the three questions, which are future
  features). It's its own part in the Running order, after the KYB intro by default: the shell reopens the individual
  workflow at the first question, and → after the last one moves on. Without it, the KYC intro ends on the switch-providers slide.
- **KYB in the portal**: *Three ways to bring a business in* (slide: API, portal, KYB onboarding form), *Go into the
  KYB onboarding form* (Form Builder, a prototype), *Onboard Booth Corporation live*, *Read a trust deed* (Trust
  Analyser, before Relationships) and *Diane's risk rolls up to the business* (the Booth re-checks).
- **Face Match, Liveness & Document Check**: *Live* (capture during the demo), *Already captured* (capture before the meeting with
  `node demo-reset.mjs link`; the demo opens the finished run) or *Don't show*.
- **The platform**: tick the Level 1, 2 and 3 stops to include. Level 2's risk and AML stops need a capture.
- **Fraud and monitoring** (phone and email, device, transactions): placeholders for now, not in the demo yet.

**Provider logos** (KYC intro): *Choose your provider* on Face Match, Liveness & Document Check (Daon, Incode, Onfido,
Sumsub, IDVerse); *Cascade across sources* on Identity (DVS, AEC, Equifax, Experian, SuperChoice); *Choose your provider*
on AML screening (ComplyAdvantage, Refinitiv World-Check, Acuris). Logos are in `logos.js` (cropped from the workflow
editor's provider logos; Equifax recoloured to red on white; Experian given its wordmark). Sumsub, IDVerse and AEC have
no logo file yet, so they show as names. Lists: `PROVIDERS` in `presenter.js`. Preview: `node shell/serve-test.mjs`,
then open `localhost:8765/panel`.

**Demo pass** (right-hand panel, under your bookmark): a green **✓ Demo pass** button to drag too, the same bookmark as
`demo-pass/install.html` (shell `build.js` rebuilds it first). For a Daon capture done outside the ▶ Leapfrog bookmark.

**Running order** (right-hand panel): move whole parts up or down: KYC intro, KYB intro, KYB in the portal,
Onboarding Diane, Level 2, Level 3 (the default order; saved tracks from before 27 Nov are moved to KYC first once). Stops inside a part keep their order. The bookmark runs the stops in this order.
The page warns if Diane comes before Booth's owners are found, or the roll-up comes before Booth is created. When the KYC
intro comes first (the default), it ends "Next: it works the same for businesses →" and the KYB intro opens with that
kicker and ends on its last step: no hand-off to Diane. If you move the KYB intro first, the KYC intro's Data in node says "Diane Nicholson" and the last KYB
slide hands on to her ("Follow one of the owners").

The page is rebuilt with the shell (`node build.js` in `shell/`). Stop ids live in `ALL_STOPS` in `shell.js`:
don't rename them, or bookmarks made earlier will skip that stop. The plain `install.html` bookmark still runs
everything.

&nbsp;

## KYB in the portal (Level 1 and 2, with the KYB option)

The portal part can start with two optional stops:

- **Three ways to bring a business in**: a slide over Entities: your systems through the API, your team in the portal,
  or the business itself through a KYB onboarding form. "In the portal" is the one done live next.
- **The KYB onboarding form**: Form Builder (`/experimental/forms`) with **Organisation KYB** ringed. It's a prototype
  (in-memory, nothing saves, "might not be released as shown"), so present it as where forms are heading.

Then Booth Corporation is onboarded live:

1. **Onboard a business**: New entity → Organisation, search "Booth Corporation", pick ABN 89060748156, Create this entity.
2. **Find the owners**: run GLB-Organization-Ownership (Confirm; about a minute).
   - Optional **Read the trust deed**: the Trust Analyser tab, Upload trust deed ringed. Upload
     `~/Desktop/demo-trusts/smsf-summers-family.pdf` (also there: `discretionary-lennox-family.pdf`, `unit-sample.pdf`);
     it reads the deed and identifies the trust parties.
3. **Who's behind it**: the Relationships tab. Diane and Jane (50% each) and Sarah (officeholder) are the SAME records
   the rest of the demo uses: the account shares people found by ownership lookups across businesses.
4. Diane's stops as before (ID + liveness capture live or already captured, the result).
5. **Re-check the business**, then **The business takes on Diane's risk**: Run a new workflow → GLB-Organization-Ownership.
   The business's roll-up reads each owner's latest ONBOARDING risk (not monitoring), so it only moves after Diane's
   capture. (Expected Unacceptable; confirm on your first run.)
6. Level 2 resolves Diane's matches, then **Re-check the business** / **The business recalculates** brings Booth down.

Each demo creates a new Booth Corporation; `demo-reset` removes every Booth Corporation by name. Only Booth and The Falcon
Company return Diane from the lookup. Fox (Jane Chopper, Tracy Isbrandt) and Dean's (Tracy Isbrandt, Dennis T Menace,
James Mathias) don't, and James isn't a test persona (no KYC record, no AML flags), so Booth stays.

&nbsp;

## Level 3: Sanctioned-country trend (illustrative)

One option on the configure page, after **Spot the trend** (the real Analytics page). No country is named anywhere.

1. **A new risk pattern**: a card over Analytics, labelled *Example insight · illustrative data*: applicants from
   sanctioned countries over 4 weeks, by ID document (driver's licence 24, passport 9, ID card 3, other 1), and a weekly
   climb 2 → 3 → 9 → 23. The standard Analytics dashboard has no breakdown by country, so this is a presenter slide, not
   product data. Numbers are in `IRAN` in `shell/shell.js` (the name is historical; stop IDs `iran-trend` and
   `iran-policy` stay so existing bookmarks keep working).
2. **Stop onboarding from sanctioned countries**: the real risk policy page opens on Geographic Risk with *View risk
   per country* ringed. The policy already scores Iran, Myanmar and North Korea at 100, so on screen the shell shows them
   at **51**, the same as the other high-risk countries (High risk: review, not fail). The panel's **⛔ Raise sanctioned
   countries to 100** button counts them up to 100 in red, tints the rows and tags each "Unacceptable · fails", on all
   three lists (address, birth country, document country). Screen only: nothing is edited. Tested 27 Nov.

The Level 2 **Your risk policy** stop is general (how much each factor counts).

&nbsp;

## Level 3: Switch the data source

One option on the configure page (*Why customers are failing*), four stops. Each has a **side panel** on the right
(what to **Say**, what to **Show**, and a tip) with the portal squeezed to the left, like the intro.

1. **Why customers are failing**: the real Analytics page. Pass rate STP this week against last, then *Why are my
   customers failing?* (KYC, NOT_FOUND is the top bar on Leapfrog because of our own test runs). Live numbers: read
   them off the page.
2. **Switch the data source**: DEMO-AUS-Onboarding-Simple in Workflow Builder, Identity check (KYC) ringed, Components
   collapsed. Press **⇄ Switch to DVS** in the panel (screen only). The real change is Provider Name → *DVS - KYC Check*.
3. **Simulate the change**: Simulate ringed; Simulate run. Its runs are canned sample runs (call them test customers).
4. **Before and after**: the side panel shows illustrative changes only (+17 points passed straight through, −75%
   KYC not-found failures, −11 points sent to review), so nothing contradicts the live Analytics figure.

Changes live in `SOURCE` in `shell/shell.js`; panel text in each stop's `side`. Preview a panel:
`localhost:8765/side?id=src-trend` (or src-switch, src-simulate, src-result).

&nbsp;

## Level 3: Talk to the AI (the third story)

One option on the configure page (*Talk to the AI*), six stops, each with a side panel. Orchestrate workflow's replies
are scripted in the prototype: the opening line matches its "Set us up for business onboarding" scenario, and the later
stops are its suggestion chips, so stick to them.

1. **Talk to the AI**: Workflows list, *Orchestrate workflow* ringed.
2. **Ask for what you need**: press **▶ Ask** in the panel. It types *"We onboard Australian businesses into business
   banking. Set us up."* into *Describe it in one sentence* at a watchable pace and sends it (tested 27 Nov). The draft workflow starts drawing; it replies in a chat on the
   right. Don't press Save draft or Publish.
3. **It asks what changes the design**: three questions, one at a time: Trusts → *Both*, Volume → *Mostly companies*,
   Trust frequency → *Regularly* (each tagged Recommended). Then *Build it*.
4. **It builds the workflow**: the canvas draws; point at the ownership step.
5. **The hard cases**: chips *What happens when it doesn't resolve?* then *Show me the non-beneficial route*.
6. **Monitoring and the plan**: *Set up monitoring*, optionally *What does it take to actually run this?*

Checked 27 Nov: the opening line triggers the business scenario, and nothing is saved (the list stays at 51 workflows;
"Business onboarding, ownership" there is a pre-existing sample).

## Page changes

When a stop moves to another portal page, the current page fades out to the portal's background, the next page loads
and settles behind that curtain (left menu shut, nothing still moving, up to about 5 seconds), then fades in. A small
spinner appears if it takes longer than 0.6 s. This replaces the white load and the jump when the left menu snapped shut.
Tested on Analytics → risk policy, 27 Nov.

&nbsp;

## Side panels (all of Level 3)

Every Level 3 stop ties back to one of the intro's three questions, using the intro's own wording: **1** (balance) is
*Spot the trend*; **2** ("a new fraud pattern, or a drop in pass rates") is both trend cards, the sanctioned-country rise
and *Why customers are failing*; **3** ("see who it affects before it goes live, with no project needed") is every fix:
the risk-policy change, the Equifax switch with Simulate, and Talk to the AI. The panel shows the question chip and,
where the answer lands, a green answer line under it ("Yes: …"); the two trend cards carry the question 2 chip too.

Every Level 3 stop has a side panel on the right. To get rid of it (say at the end of the demo), click the **×** in its
top-right corner or press **P**; **P** again brings it back for that stop. The next stop with a panel shows its own as usual. **It's for the audience**, because the screen is shared: a tag with
the intro question it answers, a title, a short paragraph, ticked points, and (where needed) a "You ask" box or a
button. What the presenter clicks or types, and what not to press, lives in the stop's speaker note (**N**).

Level 3 answers the intro's three questions:
1. *Is my onboarding getting the balance right?* → **How is onboarding performing?** (Analytics) and
   **Why are customers failing?**
2. *Will I know when it stops working?* → **A new risk pattern**, then **Change the risk policy**.
3. *Will I know the change will work, and can I make it quickly?* → **Switch the data source**, **Simulate**,
   **Same customers, new source**, then **Talk to the AI**.

A **balance meter** (the intro's Too strict ↔ Too open bar) sits at the top of the first two stories' panels, and its
needle slides from stop to stop: Analytics *Balanced?* (middle) → risk pattern *Too open* → policy changed *Balanced* →
failing ID *Too strict* (through the switch and Simulate) → before and after *Balanced*. Set per stop with
`meter: [position %, status, colour]`.

The portal's left menu is collapsed on every page load (it doesn't remember), so pages get the full width.

On *Why are customers failing?* a card over Analytics shows the fail reasons **from the FrankieOne V2 API**
(labelled with its date): for each issue, how many failed onboarding runs raised it (a failed KYC run usually raises
not found, name, date of birth and ID together, so there's no single "primary" reason to recover). The Analytics
charts are a ThoughtSpot embed the bookmark can't scroll inside, so it doesn't try. **Refresh before a demo:**
`node shell/fail-reasons.mjs` (writes `shell/fail-reasons.json`), then `node build.js` in `shell/`.

The page loads full width first; the panel slides in once it's ready. Text lives in each stop's `side`
(`q`, `kicker`, `title`, `body`, `points`, `copy`, `button`, `result`) in `shell/shell.js`; preview with
`localhost:8765/side?id=<stop id>`.

Fake button (`side.button`, `FAKES` in `shell.js`): **⇄ Switch to Equifax** on *Switch
the data source*. That stop opens with the KYC step's badge reading EXPERIAN and a "Provider" pill showing the Experian
logo; the button flicks the pill up to Equifax, turns it green ("✓ Switched") and the badge to EQUIFAX. *Simulate the
change* and *Before and after* keep it switched. The pill sits below the step, or beside it when that would cover
another step (Simulate stacks steps vertically); on Simulate the canvas is dragged down once if the run card covers the
step. All screen only; they re-apply themselves if the canvas re-renders. Tested on the real canvas and Simulate 27 Nov.

&nbsp;

## KYB mode

Click the bookmark on a business workflow (`DEMO-AUS-KYB-Simple`) and it switches to KYB mode on its own
(it spots the ABR / ASIC lookup steps). Script: `../leapfrog-opening-script-kyb.md`.

- Set-up adds a **Trust deed analysis** step after *Ownership lookup (ASIC)* (Trust Analysis, Document ID `trust-deed`
  as a placeholder). Nothing is saved.
- Data in shows a **BUSINESS** box (Booth Corporation, its ABN, Business account) instead of the credit card context.
- The canvas never shows people coming out, so the presenter draws them as cards:
  - **Trust analysis**: Michael Booth (Booth Family Trust beneficiary) pops out of the trust step.
  - **Pick out the UBOs**: Diane Nicholson, Jane Chopper, Sarah Spencer and Michael Booth. A dashed "from the trust"
    line runs from the trust step into Michael's card (on this slide and the KYC one).
  - **KYC on each owner**: each card shows ✓ ID ✓ Fraud ✓ AML and they feed into the loop, except Diane: her card
    turns amber with ✓ ID ✓ Fraud ⚠ PEP match.
  - **Roll-up**: each card shows Low risk and feeds the roll-up step; Diane shows Medium risk (amber line), so Booth
    Corporation rolls up to medium. Risk assessment says "medium, because of Diane"; at the outcome only Medium → Review
    is lit (Low and High dimmed). Set by `flag` / `level` on Diane in `UBOS`.
- After the KYC intro (the default) there's no hand-off slide: the KYB intro ends on its last step. When the KYB intro
  comes first, its last slide is "Follow one of the owners" (Diane). Either way the shell sets up both intros, in the running order, behind the
  "Getting the demo ready" screen, so switching between them has no wait.
- No score, credit card, what-if, audit or three-questions slides in KYB mode: those stay in the individual intro.
- Names, the business and the trust person live in `UBOS`, `KYB_CONTEXT` and `KYB_SETUP` at the top of `presenter.js`.

&nbsp;

## Install (once)

1. Open `install.html` (in this folder) in Chrome.
2. Drag the blue **Leapfrog present** button to your bookmarks bar.

If dragging doesn't work: create a new bookmark, name it *Leapfrog present*, and paste the
whole contents of `bookmarklet.txt` into the URL field.

&nbsp;

## Before filming

1. Open the workflow in Workflow Builder (`DEMO-AUS-Onboarding-Simple`).
2. You don't need to add the steps by hand any more. When you click the bookmark, it checks the canvas first and,
   behind a "Setting up the workflow…" screen, adds anything missing:
   - **Run Blocklist / Duplicate Check** after *Data in via API*
   - **Phone, Email, Device Fraud Check** after it (Testbed Fraud, *Email + Phone* ruleset), and deletes the old Fraud step
   - **Face Match, Liveness & Document Check** after the fraud step (IDV, *Full Bio*)

   If the steps are already there, it skips this. Nothing is saved, so the workflow resets when you reload.
   If set-up can't finish (for example the builder changes), it tells you and still opens presenter mode.
3. Put Chrome in full screen (**Cmd + Ctrl + F**).
4. Click the **Leapfrog present** bookmark.

&nbsp;

## Keys while presenting

| Key | Does |
|---|---|
| → or Space | Next step |
| ← | Previous step |
| O | Back to the overview (whole workflow, nothing highlighted) |
| P | Hide or show the right-hand card (canvas goes full width) |
| Esc | Exit presenter mode (or click the bookmark again) |

Tips:

- Keep the mouse off the canvas. Hovering a step shows its description tooltip, which you can also use deliberately.
- You can still scroll-zoom the canvas with the trackpad. Press **O** to snap back to the whole view.
- The card text lives in the `CAPTIONS` block at the top of `presenter.js`. If you edit it, re-run
  the build step in the next section and re-install the bookmark.

&nbsp;

## Rebuilding the bookmark after editing `presenter.js`

From this folder:

```bash
node build.js
```

Then reinstall the bookmark from `install.html`.

&nbsp;

> This folder sits in the public presales repo but is not committed. Keep it that way, or move it somewhere private.
