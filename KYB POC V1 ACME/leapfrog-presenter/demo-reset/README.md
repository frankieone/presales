# Leapfrog demo reset (LOCAL ONLY, never commit)

Gives the next demo a fresh Diane Nicholson on Ask FrankieOne (UAT), and sends the capture link.
Uses the `ask-frankie-v2` account from `~/.config/frankieone/uat-accounts.env`; the key is never printed.

```
node demo-reset.mjs reset [--phone 04…]   # re-seed Diane: fresh, unresolved AML alerts (a few minutes)
node demo-reset.mjs link --phone 04…      # set her mobile and text the ID + selfie link (idv_daon_device)
node demo-reset.mjs status                # the current Diane: runs, open AML alerts, mobile
```

## What a reset does

Runs the handover seeder (`~/SOW/sandbox-seeder-handover`) in Booth-only mode (`SEED_ONLY=booth`):
deletes every Diane Nicholson, Jane Chopper, Sarah Spencer and Booth Corporation, then rebuilds Booth's
full lifecycle. Diane comes back with documents, KYC, AML (historical hits resolved), transactions and a
monitoring run with **open AML alerts** for Level 2.

Why a re-seed: once the demo marks her alerts false positive, screening never raises them again, and the
API can't set a match back to unresolved (tested 25 Nov).

Diane gets a **new entity ID** every time. The shell, the demo-pass overlay and this script all find her by
name (the newest DIANE NICHOLSON), so nothing needs updating or reinstalling.

Her mobile is the seeder's, so pass `--phone` (on `reset` or `link`) before the capture.

## By hand

- **Risk policy:** in the demo, edit Iran but press **Reset changes** (don't publish). If it was published,
  set it back under Risk policy → Edit risk → Geographic Risk → View risk per country, then publish.
- **Workflows:** archive any workflow Orchestrate created during the demo.
- Booth's other links (e.g. THE FALCON COMPANY's UBO Diane) point at the deleted Diane until their
  ownership workflow is re-run.
