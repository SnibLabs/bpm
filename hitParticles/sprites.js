(function(){
  function rgba(hex, a){
    const c = hex.replace('#','');
    const r = parseInt(c.substring(0,2),16);
    const g = parseInt(c.substring(2,4),16);
    const b = parseInt(c.substring(4,6),16);
    return `rgba(${r},${g},${b},${a})`;
  }
  function makeOff(w=1,h=1){
    try { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w,h); } catch(_) {}
    try { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; } catch(_) {}
    return { width: w, height: h, getContext: () => ({ fillRect: () => {}, clearRect: () => {}, createRadialGradient: () => ({ addColorStop: () => {} }) }) };
  }
  function nearestBucketRadius(buckets, sizePx){
    let best = { r: buckets[0], idx: 0 };
    for (let i = 1; i < buckets.length; i++) {
      const r = buckets[i];
      if (Math.abs(r - sizePx) < Math.abs(best.r - sizePx)) best = { r, idx: i };
    }
    return best;
  }
  function ensureSprites(cache, bucketRadii, colorHex){
    if (cache.has(colorHex)) return;
    const buckets = [];
    for (const r of bucketRadii) {
      const cv = makeOff(Math.max(2, r*2+4), Math.max(2, r*2+4));
      const ctx = cv.getContext('2d');
      const cx = cv.width/2; const cy = cv.height/2;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0.0, rgba('#ffffff', 0.95));
      g.addColorStop(0.4, rgba(colorHex, 0.75));
      g.addColorStop(1.0, rgba(colorHex, 0.0));
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0,0,cv.width,cv.height);
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r*2, r*2);
      buckets.push({ r, canvas: cv });
    }
    cache.set(colorHex, buckets);
  }
  window.EDMHitParticleSprites = { ensureSprites, nearestBucketRadius, makeOff, rgba };
})();