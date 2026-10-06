/* Leapfrog "demo pass" bookmarklet. LOCAL ONLY: never commit (the presales repo is public).
   In the UAT portal, shows the sample-licence customer's onboarding result as production would: name and licence
   number as printed on the card, KYC matched, workflow Passed, Low risk. ID photo, selfie and biometrics untouched.
   Screen only: nothing is saved. Click again (or refresh) to switch it off.

   The Entities list and the entity page are separate apps (a full page load between them), so the bookmarklet
   reloads the portal inside a full-screen frame on this page. Clicking around inside it never reloads the page,
   so the overlay stays on for the whole demo. The address bar stays on the starting page (changing it
   would make the portal underneath reload). */
(() => {
  const KEY = '__lfDemoPass';
  if (window.top[KEY]) { window.top[KEY].off(); return; }
  if (window !== window.top) return;

  /* @include fixes.js */

  // ---- Run the portal inside a full-screen frame so navigation never drops the overlay ----
  const frame = document.createElement('iframe');
  // The entity app breaks out of frames (it navigates the top window). A sandbox without
  // allow-top-navigation blocks that, so the entity page loads inside the frame instead.
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads');
  frame.src = location.href;
  frame.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:2147483647;background:#fff';
  document.documentElement.style.overflow = 'hidden';
  document.body.appendChild(frame);

  let obs = null, raf = 0, busy = false;
  const apply = () => {
    if (busy) return;
    busy = true;
    try {
      const win = frame.contentWindow, doc = frame.contentDocument;
      if (!doc?.body) return;
      if (doc.title) document.title = doc.title;
      lfFixes(doc);
    } finally { busy = false; }
  };
  const hook = () => {
    obs?.disconnect();
    const win = frame.contentWindow, doc = frame.contentDocument;
    if (!doc?.body) return;
    obs = new win.MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(apply); });
    obs.observe(doc.body, { childList: true, subtree: true, characterData: true });
    apply();
  };
  frame.addEventListener('load', hook);
  const poll = setInterval(apply, 1000); // catches in-app route changes the observer might miss

  window[KEY] = { off: () => {
    obs?.disconnect(); clearInterval(poll); delete window[KEY];
    let url = location.href;
    try { url = frame.contentWindow.location.href; } catch (e) { /* keep current */ }
    location.href = url;
  } };
})();
