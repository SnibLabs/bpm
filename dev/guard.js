(function(){
  const OVERLAP_FORBIDDEN = new Set(['targets','notes','lanes','interactive']);
  const State = { frame: 0, seen: new Set(), layerCats: { static: new Set(), dynamic: new Set() }, warns: 0 };

  function beginFrame(){
    State.frame++;
    State.seen.clear();
    State.layerCats.static.clear();
    State.layerCats.dynamic.clear();
    State.warns = 0;
  }

  function register(layer, category, id){
    const key = `${layer}|${category}|${id}`;
    if (State.seen.has(key)) {
      if (State.warns < 10) { try { console.warn('[DevGuard] Duplicate draw in same frame:', key); } catch(_) {} State.warns++; }
      return;
    }
    State.seen.add(key);
    if (layer === 'static' && OVERLAP_FORBIDDEN.has(category)) {
      if (State.warns < 10) { try { console.warn('[DevGuard] Static layer attempted to draw interactive content:', key); } catch(_) {} State.warns++; }
    }
    if (layer === 'static') State.layerCats.static.add(category);
    else State.layerCats.dynamic.add(category);
  }

  function getSummary(){
    return {
      staticVignette: State.layerCats.static.has('vignette'),
      dynamicTargets: State.layerCats.dynamic.has('targets'),
      dynamicNotes: State.layerCats.dynamic.has('notes'),
      dynamicLanes: State.layerCats.dynamic.has('lanes'),
      warns: State.warns
    };
  }

  function renderOverlay(ctx){
    const s = getSummary();
    const show = (window.EDMSettings && typeof window.EDMSettings.devLayerHUD === 'function') ? window.EDMSettings.devLayerHUD() : false;
    if (!show) return;
    ctx.save();
    const fs = Math.max(12, Math.round(ctx.canvas.height * 0.02));
    ctx.font = `700 ${fs}px Orbitron, Arial, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    const lines = [
      'Layers:',
      `Static Vignette: ${s.staticVignette ? 'ON' : 'OFF'}`,
      `Dynamic Lanes:   ${s.dynamicLanes ? 'ON' : 'OFF'}`,
      `Dynamic Targets: ${s.dynamicTargets ? 'ON' : 'OFF'}`,
      `Dynamic Notes:   ${s.dynamicNotes ? 'ON' : 'OFF'}`,
      s.warns ? `WARN x${s.warns}` : ''
    ].filter(Boolean);
    let x = Math.max(8, Math.round(ctx.canvas.width * 0.012));
    let y = Math.max(8, Math.round(ctx.canvas.height * 0.012));
    const pad = Math.round(fs * 0.4);
    const w = Math.round(ctx.canvas.width * 0.32);
    const h = pad + lines.length * (fs + Math.round(fs*0.25)) + pad;
    // panel bg
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#00000080';
    ctx.fillRect(x-6, y-6, w, h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    // text
    for (let i=0;i<lines.length;i++){
      const t = lines[i];
      ctx.strokeText(t, x, y);
      ctx.fillText(t, x, y);
      y += fs + Math.round(fs*0.25);
    }
    ctx.restore();
  }

  window.EDMDevGuard = { beginFrame, register, getSummary, renderOverlay };
})();