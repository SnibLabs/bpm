(function(){
  function rgba(hex, a){
    const c = String(hex||'').replace('#','');
    const r = parseInt(c.substring(0,2)||'00',16);
    const g = parseInt(c.substring(2,4)||'00',16);
    const b = parseInt(c.substring(4,6)||'00',16);
    return 'rgba('+r+','+g+','+b+','+(a||0)+')';
  }
  function makeOff(w=1,h=1){
    try { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w,h); } catch(_) {}
    try { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; } catch(_) {}
    return { width: w, height: h, getContext: () => ({ fillRect: () => {}, clearRect: () => {}, createRadialGradient: () => ({ addColorStop: () => {} }) }) };
  }
  function labelColor(label){
    switch(label){
      case 'PERFECT': return '#ffe066';
      case 'GREAT':   return '#3afca8';
      case 'GOOD':    return '#00f2fe';
      case 'OK':      return '#fbbf24';
      case 'MISS':    return '#f72585';
      case 'FEVER':   return '#ffd166';
      case 'FEVER_END': return '#69dbff';
      default:        return '#ffffff';
    }
  }
  function drawFeedbackFrame(ctx, q, x, y, w, h, color){
    const tierLow = (q.shadowMul || 1) <= 0.4;
    ctx.save();
    const thickness = Math.max(Math.min(w, h) * 0.06, 4);
    const radius = Math.max(Math.min(w, h) * 0.13, 10);
    ctx.lineWidth = thickness;
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.95;
    if (!tierLow){
      ctx.shadowColor = color;
      const maxBlur = Math.max(w, h) * 0.18;
      ctx.shadowBlur = Math.min(maxBlur, Math.max(w, h) * 0.18 * (q.shadowMul || 1));
    }
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function ensureRingSprites(renderer){
    const key = `${renderer.canvas.width}x${renderer.canvas.height}`;
    if ((renderer._ringSprite && renderer._lastRingKey === key) && renderer._ringSpritesByDir.left && renderer._ringSpritesByDir.right && renderer._ringSpritesByDir.up && renderer._ringSpritesByDir.down) return;
    const baseR = Math.max(24, Math.round(Math.min(renderer.canvas.width, renderer.canvas.height) * 0.06));
    const thickness = Math.max(2, Math.round(baseR * 0.2));
    const diam = baseR * 2 + thickness * 4;
    const makeRing = (color) => {
      const cv = makeOff(diam, diam);
      const ctx = cv.getContext('2d');
      const cx = diam/2, cy = diam/2;
      const gOuter = ctx.createRadialGradient(cx, cy, baseR, cx, cy, baseR + thickness);
      const c = color || '#ffffff';
      gOuter.addColorStop(0, rgba(c, 0.0));
      gOuter.addColorStop(0.7, rgba(c, 0.6));
      gOuter.addColorStop(1, rgba(c, 0.0));
      ctx.fillStyle = gOuter;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + thickness, 0, Math.PI * 2);
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2, true);
      ctx.closePath();
      ctx.fill();
      return cv;
    };
    renderer._ringSprite = makeRing('#ffffff');
    renderer._ringSpritesByDir = {
      left: makeRing(window.EDMUtils.arrowColor('left')),
      down: makeRing(window.EDMUtils.arrowColor('down')),
      up: makeRing(window.EDMUtils.arrowColor('up')),
      right: makeRing(window.EDMUtils.arrowColor('right')),
    };
    renderer._lastRingKey = key;
  }

  window.EDMFeedbackHelpers = { rgba, makeOff, labelColor, drawFeedbackFrame, ensureRingSprites };
})();