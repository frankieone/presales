# Embedded OneSDK — Journey demo

A presales demo of the **new embedded journey** API (`oneSdk.journey()`), shipped in
OneSDK **v1.10.0**. It exists to answer one question in a customer call: *how much
code does embedded actually take now?*

Answer, for a fully branded flow:

```javascript
const result = await oneSdk
  .journey('idv', {
    container: document.getElementById('verify'),
    withWelcome: true,
    withConsent: true,
    withReview: true,
    style: { primaryColor: '#0B5C4F', secondaryColor: '#C9A227' },
    welcome: { /* your copy */ },
    consent: { /* your copy */ },
    result:  { /* your copy */ },
  })
  .start();
```

## Running it

```bash
cp env.example .env.local   # fill in your UAT credentials
npm install
npm run dev                 # http://localhost:5173
```

Requires `@frankieone/one-sdk` **>= 1.10.0** — `journey()` does not exist before that.

## Testing it locally

```bash
npm install
npm run dev          # http://localhost:5173
```

`.env.local` already holds UAT credentials. Open devtools — every analytics event
prints as `[analytics] journey_step_entered {…}` alongside the on-screen funnel.

### 1. Every outcome, no camera needed

Pick **Simulate an outcome** and run. Each fixture settles the journey from a
fixture with no vendor, document or backend decision, so you can walk a customer
through all five branches in a call:

| Choose | You should see |
| --- | --- |
| `success/verified` | Green tick, "Grant access" |
| `success/captured` | Amber "!", "Do NOT grant access — verify server-side first" |
| `pending/manual_review` | Amber, "Wait for the webhook" |
| `declined/blocklisted` | Red, "Deny" |
| `error/session_expired` | Red, "Check `recoverable` first" |

Note `success/*` waits for you to click the result screen's CTA before settling —
that is the `cta` behaviour, not a hang.

### 2. Drop-off tracking (the main event)

1. Preset **Full journey**, Simulate **off**, click *Run this journey*.
2. Sit on the Welcome screen a few seconds — watch the funnel tick up live.
3. Click through Welcome, then Consent.
4. Hit **Abandon** in the green header at any point.

The funnel marks that step `DROPPED OFF`, the red callout names it, and
`journey_abandoned` fires with the step and dwell time. Try abandoning at
different points — Welcome, Consent, during vendor load, during capture — and
confirm the attribution moves with you.

Then run one to completion with `success/verified` and confirm **no** drop-off is
recorded. That negative case matters as much as the positive one.

### 3. Branding and copy

Edit `src/brand.js` — change `style.primaryColor` and any `copy` string, save,
and the journey restyles on the next run. Good live demo move: change the colour
in front of the customer.

### 4. Capture-only (design-system-first customers)

Preset **Capture only**. Our React Welcome and Consent render first, then the
journey mounts *only* the camera, then our own result screen. The funnel shows
`Welcome (yours)` / `Consent (yours)` beside the SDK's steps — that is
`enterHostStep()` doing its job.

### 5. Real camera capture

This is the part that needs a real device.

- **Desktop:** `localhost` is a secure context so `getUserMedia` works and the
  webcam opens. Fine for proving the camera mounts; a laptop webcam is poor at
  actually scanning a document.
- **Phone (what you want for a real run):** `npm run dev:host` exposes the server
  on your LAN, but **a LAN IP over plain HTTP is not a secure context, so the
  camera will not open.** Put it behind an HTTPS tunnel:

  ```bash
  npm run dev:host
  cloudflared tunnel --url http://localhost:5173    # or: ngrok http 5173
  ```

  Open the https:// URL on your phone.

> **Note:** Headless Chrome cannot load the Daon vendor SDK (it 500s), which
> settles `error / vendor_offline`. If you see that on a real device too, it is
> the vendor or the account, not this code — check the recipe's
> `VITE_FRANKIE_IDV_PROVIDER`.

### UAT test documents

See [UAT test data](https://docs.frankieone.com/docs/uat-test-data) for documents
that drive a pass vs a fail.

## What the demo shows

The left panel is demo scaffolding. The right panel is what the applicant sees.
Three presets, all the *same* `journey()` call with a different options object:

| Preset | Config | Pitch |
| --- | --- | --- |
| **Full journey** | all screens on, branded, reworded | Hosted-equivalent, running in your page. The default — most customers land here. |
| **Capture only** | every `with*` off, `withResult: false` | You own every screen except the camera. |
| **Capture, verify later** | `triggerVerificationOnSubmit: false` | Captures and saves, runs no check. Settles `success / captured`. |

The **Classic embedded** tab keeps the old hand-assembled split flow, for contrast —
and because split flow is one of the two flows a journey does not cover yet.

### Simulating outcomes

The `simulate` dropdown settles the journey from a fixture — no camera, no document,
no backend decision — so every branch of a customer's `switch` can be shown in a call.
Development only; it mounts no screen.

## Branding and copy

Everything brandable lives in **`src/brand.js`**. Point `style` at the customer's
palette, drop in their logo URL, reword `copy`, and nothing else needs touching.

Two shapes that are easy to get wrong (the published type for the first is
currently inaccurate):

```javascript
// ListInfo — an OBJECT with a content array, not a bare array
instructions: { label: 'Before you start', content: [{ label: '…' }] }

// checkbox — Omit<ListInfo,'label'>, so the text goes in content
checkbox: { content: [{ label: 'I have read the above…' }] }
```

### Gotcha: a `cta` changes when the journey settles

Give a result state a `cta` and that state resolves **on the click** instead of on
render. `result: { SUCCESS: { cta } }` means a successful journey waits for the
applicant to acknowledge it, while a declined one still resolves immediately.
Verified here across all five outcomes.

### Scope of `style` tokens

`primaryColor` paints buttons, checkbox accent and instruction icons. `fontFamily`
is scoped to the form and its inputs only — it does **not** restyle buttons. That is
the documented behaviour, not a bug.

## Drop-off analytics

The most common reason customers insist on embedded: knowing exactly which screen
an applicant abandoned on. `src/analytics.js` implements it, and the left panel
shows a live funnel — per-step dwell time, stumbles, and a callout naming the step
where the applicant was lost.

```javascript
import { createJourneyTracker } from './analytics';

const tracker = createJourneyTracker({
  sink: ({ name, props }) => gtag('event', name, props), // or Segment, Amplitude…
});
tracker.attach(oneSdk);

tracker.beginRun({ flow: 'idv', preset: 'full' });
const result = await oneSdk.journey('idv', { … }).start();
tracker.endRun(result);  // emits journey_abandoned with the exact step
```

Events emitted: `journey_started`, `journey_first_paint`, `journey_step_entered`,
`journey_step_completed`, `journey_step_failed`, `journey_friction`,
`journey_abandoned`, `journey_completed`.

### ⚠️ It is built on telemetry, which is not a supported analytics channel

`journey()` deliberately hides its screens: the host gets one `JourneyResult` and
no per-screen callbacks. The per-screen events (`form:welcome:ready` and friends)
are emitted on form components the journey creates internally and never hands
out, so `oneSdk.on('form:welcome:ready', …)` **never fires for a journey**.

The only channel that exposes screen-level progress is `telemetry`, which mirrors
every transition via the SDK's own `FormTelemetryDict`:

```
FORM:WELCOME:LOADED   screen rendered  -> step entered
FORM:WELCOME:READY    CTA clicked      -> step completed
```

That is what this tracker consumes. But the docs say telemetry is *"used
internally by FrankieOne for diagnostic and troubleshooting purposes… not
intended for use in your application logic or analytics."* So the mapping is
accurate but **unsupported** — names could change without being treated as
breaking. Get a supported public step event before a customer builds reporting
on this. Only `STEP_EVENTS` needs rewiring when one lands.

### Host-owned screens join the same funnel

In the capture-only preset the SDK emits telemetry for capture only, so a
drop-off on *your* welcome or consent screen is invisible to it. Declare those
screens and report them yourself — they land in the same funnel, indistinguishable
downstream:

```javascript
tracker.beginRun({ flow: 'idv', hostSteps: [
  { key: 'HOST_WELCOME', label: 'Welcome (yours)', before: 'PREPARING' },
]});
tracker.enterHostStep('HOST_WELCOME');
tracker.completeHostStep('HOST_WELCOME');
```

### Two traps found while building this

- **`SUBMIT` fires twice** and means different things each time — once after
  consent (entity saved, vendor about to load) and once before verification.
  Treating the first as "verifying" put the applicant on the Verifying step
  before they had seen a camera, and misattributed every mid-capture drop-off.
- **The vendor-load gap needs its own step.** Between consent completing and the
  vendor mounting, no screen event fires. Without a `PREPARING` step, anyone who
  bailed while the vendor SDK downloaded — the slowest moment on a phone — left
  no open step and the drop-off could not be attributed at all. When the vendor
  fails outright, `IDV:SESSION_DATA_GENERATED` never fires either, so the
  pre-capture `SUBMIT` is the only signal that the applicant left the forms.

## Config notes

- `recipe.idv.provider.name` is required for `journey('idv')` and is set at
  `OneSdk()` init, **not** in journey options. See `VITE_FRANKIE_IDV_PROVIDER`.
- `recipe.form` is required by every journey.
- The journey empties its container on teardown — keep that element dedicated to it.

## What has and hasn't been verified here

Verified in a real browser against UAT: SDK init and token minting, the real
(non-simulated) journey mounting, branded copy on welcome/consent, `primaryColor`
painting, all five outcome branches settling, CTA-driven settlement, and the
capture-only preset running with host-owned welcome/consent/result screens.

**Not verified:** live camera capture and a real document scan through the vendor —
that needs a physical device and an actual ID. Run it on a laptop or phone before
putting it in front of a customer.
