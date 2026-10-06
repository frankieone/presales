/**
 * Single swap point for a branded demo.
 *
 * Everything a customer would want to change about how the journey LOOKS and
 * READS lives here. Point `style` at their palette, drop their logo URL in, and
 * reword `copy` — no other file needs touching.
 *
 * `style` tokens are passed straight to `journey({ style })`. The SDK scopes
 * them to the mount element and reverts them on teardown, so they cannot leak
 * into the surrounding page.
 */

export const BRAND = {
  name: 'Meridian Bank',
  shortName: 'Meridian',
  initials: 'MB',

  // --- Tokens the journey itself consumes -------------------------------
  // See /docs/embedded-flows/journey/configuration#branding
  style: {
    primaryColor: '#0B5C4F',   // buttons, checkbox accent, instruction icons
    secondaryColor: '#C9A227', // loaders / loading indicators
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    // logo: 'https://your-cdn.example.com/logo.svg',
  },

  // --- Tokens only our own React chrome consumes ------------------------
  shell: {
    headerBg: '#0B5C4F',
    accent: '#C9A227',
    pageBg: '#F4F6F5',
  },

  /**
   * Copy overrides. These are the form module's native screen configs,
   * forwarded verbatim by the journey — the journey never reshapes them.
   * See /docs/sdk-reference/form-module/configuration
   */
  copy: {
    welcome: {
      title: { label: 'Let’s confirm it’s really you' },
      descriptions: [
        { label: 'Meridian is required by law to verify your identity before your account can be opened. It takes about two minutes.' },
      ],
      // ListInfo = { label?, content: Content[] } — NOT a bare array.
      instructions: {
        label: 'Before you start',
        content: [
          { label: 'Have your passport or Australian driver’s licence ready' },
          { label: 'Find a well-lit spot and remove any glare from the document' },
          { label: 'Allow camera access when your browser asks' },
        ],
      },
      cta: { label: 'Start verification' },
    },

    consent: {
      title: { label: 'Your privacy, your call' },
      descriptions: [
        { label: 'We use your ID document and a short selfie to confirm your identity. Your data is encrypted in transit and at rest, and is never used for marketing.' },
      ],
      // checkbox is Omit<ListInfo,'label'> — the text goes in `content`.
      checkbox: {
        content: [
          { label: 'I have read the above and consent to Meridian Bank collecting and verifying my identity information.' },
        ],
      },
      cta: { label: 'I agree — continue' },
    },

    review: {
      title: { label: 'Check your details' },
      descriptions: [
        { label: 'We read these straight off your document. Correct anything that looks wrong before we run the check.' },
      ],
      cta: { label: 'Confirm and verify' },
    },

    captureLoader: {
      title: { label: 'Starting your camera' },
      descriptions: [{ label: 'This only takes a moment.' }],
    },

    verifying: {
      title: { label: 'Verifying your identity' },
      descriptions: [
        { label: 'We’re running your details against our checks. Please don’t close this window.' },
      ],
    },

    /**
     * Result cards, keyed by state. Naming a key overrides only that key —
     * everything unset keeps the SDK default.
     *
     * Note: giving a state a `cta` changes settlement timing — that state then
     * resolves on the click rather than on render.
     */
    result: {
      SUCCESS: {
        title: { label: 'You’re verified' },
        descriptions: [{ label: 'Thanks — your identity is confirmed and your Meridian account is ready to go.' }],
        cta: { label: 'Continue to my account' },
      },
      PENDING: {
        title: { label: 'We’re still reviewing' },
        descriptions: [{ label: 'One of our team is taking a closer look. We’ll email you within one business day.' }],
      },
      FAIL: {
        title: { label: 'We couldn’t verify you' },
        descriptions: [{ label: 'Nothing is wrong with your account. Call us on 13 00 00 and we’ll sort it out another way.' }],
      },
      TIMEOUT: {
        title: { label: 'Your session expired' },
        descriptions: [{ label: 'For your security we ended the session. You can start again from scratch.' }],
      },
      PROVIDER_ERROR: {
        title: { label: 'Something went wrong on our side' },
        descriptions: [{ label: 'That’s on us, not you. Please try again in a few minutes.' }],
      },
    },
  },
};

export default BRAND;
