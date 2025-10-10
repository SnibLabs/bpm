(function(){
  // UI Scale Manager: computes a base UI scale, DPR hint, and HUD padding
  function readOverrideOr(baseScale) {
    try {
      if (window.EDMSettings && typeof window.EDMSettings.uiScaleOverride === 'function') {
        const v = window.EDMSettings.uiScaleOverride();
        if (v != null && isFinite(v)) return v;
      } else if (window.EDMSettings && window.EDMSettings.get) {
        const v = window.EDMSettings.get().uiScaleOverride;
        if (v != null && isFinite(+v)) return Math.max(0.8, Math.min(1.4, +v));
      }
    } catch(_) {}
    return baseScale;
  }

  function setVars(){
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
    const vw = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
    const vh = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);

    // Base scale derived from the smaller viewport dimension; clamped for sanity
    const shortSide = Math.min(vw, vh);
    const computedBase = Math.max(0.9, Math.min(1.6, shortSide / 900));
    const finalScale = readOverrideOr(computedBase);

    const root = document.documentElement;
    root.style.setProperty('--ui-scale', String(finalScale));
    root.style.setProperty('--ui-dpr', String(dpr));

    // Base font size using clamp-like behavior for accessibility; can be used by rem if desired
    const fontBase = Math.round(14 * finalScale + Math.min(10, (vw + vh) / 400));
    root.style.setProperty('--font-base', fontBase + 'px');

    // HUD padding guidance (used by CSS or scenes that read CSS variables)
    const hudPad = Math.round(12 * finalScale + (vh / 160));
    root.style.setProperty('--hud-pad', hudPad + 'px');

    // Note: Safe-area insets are handled via CSS env() in styles/base.css
  }

  let rafId = 0;
  function onResize(){
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(setVars);
  }

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });
  document.addEventListener('DOMContentLoaded', setVars, { once: true });
  setVars();

  // Expose for scripts that want to force a recompute
  window.EDMUIScale = { refresh: setVars };
})();