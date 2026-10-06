# Demo pass (LOCAL ONLY, never commit)

A bookmarklet for the UAT portal (Ask FrankieOne account). After a live Daon capture, it shows the
customer's onboarding result the way production would. Screen only: nothing is saved.

## Why

In UAT the Daon OCR misreads the sample licence: the middle name (Passall) lands in the surname field. So the
entity comes back as "DIANE PASSALL", KYC finds no match and the workflow fails. In production the OCR reads
the real document correctly.

## What it changes

On the entity page:
- Name "DIANE PASSALL" → "DIANE PASSALL NICHOLSON" (as printed on the licence): header, KYC and OCR details.
- Licence number (KYC) and Document Number (OCR) → 11111111, as printed on the sample licence.
- Red ✕ step icons → green ticks; Failed / Manually failed → Passed.
- KYC card: grey border, no red message, no Resolve. Name and date of birth matched in two sources
  (Australian Gov ID - Drivers Licence, Australian Credit Bureau). Address stays "No Match", as on a real pass.
- Driver's licence "No Match" → matched against the licence source.
- Risk → Low risk (if it isn't already).
- Hides the "Send a link to retry" banner and "Result updated automatically" notes.

On the Entities list (click it again after going Back, since the list is a separate page load): that customer's
row shows the fixed name, Passed, and no issue tags.

Not changed: the ID photo, selfie, OCR fields other than the name, biometrics, audit log, other tabs.

## Use

1. Open `install.html` and drag **✓ Demo pass** to the bookmarks bar.
2. Run the Daon capture, open the customer's entity, click **✓ Demo pass**.
3. Back on the Entities list, click it again.
4. Click it again on a page where it's on (or refresh) to switch it off.

## Edit

Change `NAME_FIX`, `FIELD_FIX` or `SOURCES` at the top of `demo-pass.js`, then run `node build.js`.
