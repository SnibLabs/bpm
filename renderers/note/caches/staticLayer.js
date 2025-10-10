(function(){
  // The static layer should only cache non-interactive backdrops for the note area.
  // Optional: a purely decorative vignette can be enabled via settings.
  function rebuild(renderer){
    const sl = renderer._staticLayer;
    const sctx = sl.ctx;
    sl.canvas.width = renderer.canvas.width;
    sl.canvas.height = renderer.canvas.height;
    sctx.clearRect(0,0,sl.canvas.width,sl.canvas.height);

    // Optional static vignette — controlled by settings
    const enableVignette = (window.EDMSettings && typeof window.EDMSettings.enableStaticVignette === 'function') ? window.EDMSettings.enableStaticVignette() : false;
    if (enableVignette && renderer._vignetteTex) {
      try {
        const dirs = (window.EDMConstants && window.EDMConstants.DIRECTIONS) ? window.EDMConstants.DIRECTIONS : ['left','down','up','right'];
        for (const dir of dirs) {
          const tex = renderer._vignetteTex[dir];
          if (!tex) continue;
          // top vignette
          if (tex.top && tex.top.canvas) {
            const x = (tex.x|0) - Math.floor(tex.top.w/2);
            const y = Math.floor(tex.top.gy - tex.top.h/2);
            sctx.globalCompositeOperation = 'screen';
            sctx.globalAlpha = 0.8;
            try { sctx.drawImage(tex.top.canvas, x, y); } catch(_) {}
          }
          // bottom vignette
          if (tex.bottom && tex.bottom.canvas) {
            const x2 = (tex.x|0) - Math.floor(tex.bottom.w/2);
            const y2 = Math.floor(tex.bottom.gy - tex.bottom.h/2);
            sctx.globalCompositeOperation = 'screen';
            sctx.globalAlpha = 0.75;
            try { sctx.drawImage(tex.bottom.canvas, x2, y2); } catch(_) {}
          }
        }
        // Dev guard: mark static vignette draw
        try { if (window.EDMDevGuard && typeof window.EDMDevGuard.register === 'function') window.EDMDevGuard.register('static','vignette','noteArea'); } catch(_) {}
      } catch(_) {}
    }

    sl.valid = true;
  }
  window.EDMNoteStaticLayer = { rebuild };
})();