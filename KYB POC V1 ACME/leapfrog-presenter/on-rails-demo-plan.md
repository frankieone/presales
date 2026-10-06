# Leapfrog demo on rails — run of show

*LOCAL ONLY, never commit. Draft 25 Nov 2026, account: Ask FrankieOne (UAT).*

&nbsp;

## The idea

One presenter drives the whole demo. It loads the portal inside a full-screen frame, so moving between pages
never drops it. The salesperson presses → and the presenter takes them to the next screen, with captions and
fixes in place. Everything they do in the portal is real, except where UAT gives the wrong answer.

Real actions (AML resolves, risk policy edit) are saved for real, then **reset after the demo**.

&nbsp;

---

&nbsp;

## Run of show

| # | Screen | What happens | Real or overlay |
|---|---|---|---|
| **Intro** | | | |
| 0 | Workflow Builder, `DEMO-AUS-Onboarding-Simple` | The opening script we've written | Overlay (existing presenter) |
| **Level 1: onboarding** | | | |
| 1 | Entities list → **Diane Nicholson** | Open her entity. She already has history | Real |
| 2 | Diane → send the link | Text the ID + selfie link to the salesperson's phone. Use an `idv_daon_device` hosted link (the portal's Send link → Biometrics/OCR drops the ID photo); needs the API key for now | Real |
| 3 | Phone | Photo of the sample licence, selfie | Real (Daon) |
| 4 | Diane → new onboarding run | ID, selfie, KYC: **Passed**, Low risk; name and licence as printed on the card | Real photos, **overlay** on the UAT OCR misread |
| **Level 2: compliance team** | | | |
| 4b | Diane → `Basic-Monitoring-CA` → **Run workflow** | "Monitoring runs every day": re-screens her. Needed because the capture hides her old AML matches | Real |
| 5 | Diane → `Basic-Monitoring-CA` | **Needs attention**: 4 potential AML matches (PEP, adverse media) | Real |
| 6 | Resolve the AML alerts | Mark false positives / true positive, add a comment | Real, **reset after** |
| 7 | Re-run risk | Risk level moves | Real, **reset after** |
| 8 | **Audit Report** tab | Every step above, with who and when | Real |
| 9 | Risk and rules → **Risk policy** | Edit Geographic Risk: a flood of fraud from Iran, raise its score | Real, **reset after** |
| **Level 3: improve it** | | | |
| 10 | **Analytics** | "Why are my customers failing?" and AI Highlights: find the signal | Real (ThoughtSpot) |
| 11 | Workflows → **Orchestrate workflow** | Describe the change in one sentence; it builds a new workflow | Real |
| 12 | New workflow → **Simulate** | Run a test case through it and show the path | Real |
| 13 | Close | The planning view (balance meter, simulate the impact) as **where we're heading** | Overlay (existing finale) |

&nbsp;

---

&nbsp;

## What I checked today

- **Framing works.** The portal loads inside a sandboxed frame. A real click from the Entities list into an entity
  stays inside it, so the presenter survives page changes.
- **Diane `df741b58`** has three runs: `AUS-Basic2V-TwoPlus` Passed, `GLB-AML-Basic` Passed, `Basic-Monitoring-CA`
  **Needs attention**, Unacceptable, 4 potential matches + 3 false positives. Good level 2 material as it is.
- **Analytics** loads real ThoughtSpot charts: pass rate over time, "Why are my customers failing?" (KYC not found
  is the top reason), AI Highlights, plus AML and AML Monitoring tabs. It's a separate site inside the page, so the
  presenter can point at it but can't change it.
- **Orchestrate workflow** builds a **new** workflow from a sentence ("What do you onboard?"). It doesn't edit or
  copy an existing one.
- **Simulate** (in the workflow editor) runs **one test case** and shows its path (passed, review, failed, error).
  It doesn't compare two versions across your customers. That comparison stays in the "where we're heading" finale.
- **Risk policy** has Edit risk and a Geographic Risk category.

&nbsp;

---

&nbsp;

## Reset after each demo

| What changed | How to reset |
|---|---|
| Diane's AML alerts resolved, risk re-run | Re-run the seeder for Diane only. It deletes old Dianes and creates a fresh one with new alerts (**her ID changes**, so the presenter finds her by name) |
| The sample-licence capture | Same seeder run removes it, or leave it |
| Risk policy (Iran) | Set the score back. By hand, or the presenter does it on a "Reset" key |

The seeder is `~/SOW/sandbox-seeder-handover`, run locally. Salespeople can't run it, so either:
- **you run it** (or a scheduled job does) before each demo day, or
- the presenter gets a **"Reset demo" button** that calls the API directly (needs the account key in the browser, so
  only for your machine).

&nbsp;

---

&nbsp;

## Open questions

1. **Send link from Diane's entity.** Does the capture land on her as a new workflow run, and does the OCR misread
   overwrite her name or licence on the profile? Needs one real capture to find out.
2. **Which workflow does the link run?** The Send link dialog decides, and the overlay needs to know which one to fix.
3. **Level 3 signal.** Which trend do we point at? "KYC not found" is real today, but it depends on whatever
   entities are on the account that week.
4. **Who resets, and when?** You before each demo, or a daily job.

&nbsp;

---

&nbsp;

## Build order

1. **Presenter shell.** Move the presenter into the frame, so one bookmark runs the whole demo across pages.
2. **Level 1.** Test a capture on Diane, then point the demo-pass fixes at her new run.
3. **Level 2.** Captions and stops for AML resolve, re-run risk, audit, and the risk policy edit. A reset script.
4. **Level 3.** Stops for Analytics, Orchestrate and Simulate, then the existing finale.
