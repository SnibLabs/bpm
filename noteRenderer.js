class EDMNoteRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');

        this._arrowBitmaps = { left: null, right: null, up: null, down: null };

        this._q = { shadowMul: 1, trailMul: 1, reflectionMul: 1, pulseMul: 1, noteSpriteTierCount: 3, holdGlowEnabled: true };
        this._lastQSig = null;
        this._pulse = { scale: 1, alphaBoost: 0 };

        this._flowBoost01 = 0;
        this._feverTheme = 0;

        this._laneFlashes = [];

        this._geom = { noteLaneX: null, yStart: 0, yEnd: 0 };
        const makeOff = window.EDMNoteHelpers ? window.EDMNoteHelpers.makeOff : (w=1,h=1)=>{ const cv=document.createElement('canvas'); cv.width=w; cv.height=h; return cv; };
        this._staticLayer = { canvas: makeOff(1,1), ctx: null, valid: false };
        this._staticLayer.ctx = this._staticLayer.canvas.getContext('2d');
        this._grads = { reflection: null, feverBottom: null };
        this._trailStrips = {};
        this._holdStrips = {};
        this._holdGlowStrips = {};
        this._vignetteTex = {};
        this._noteSprites = { tiers: [], byDir: { left:{}, down:{}, up:{}, right:{} } };
        this._makeOff = makeOff;
    }

    _isLowTier() { return (this._q.shadowMul || 1) <= 0.4 || (this._q.trailMul || 1) <= 0.55; }
    _isMedTier() { return !this._isLowTier() && (this._q.shadowMul || 1) < 0.85; }

    setArrowBitmaps(map) {
        this._arrowBitmaps = Object.assign({ left:null, right:null, up:null, down:null }, map || {});
        if (window.EDMNoteCaches && window.EDMNoteCaches.buildNoteSprites) window.EDMNoteCaches.buildNoteSprites(this);
    }

    setGeometry(noteLaneX, yStart, yEnd) {
        this._geom = { noteLaneX, yStart, yEnd };
        this._invalidateCaches(true);
    }

    setQualitySettings(settings) {
        const next = Object.assign({ shadowMul: 1, trailMul: 1, reflectionMul: 1, pulseMul: 1, noteSpriteTierCount: 3, holdGlowEnabled: true }, settings || {});
        try {
            const s = Number(next.shadowMul || 0);
            this.ctx.imageSmoothingQuality = (s === 0) ? 'low' : (s < 0.85 ? 'medium' : 'high');
        } catch(_) {}
        const sig = `${Number(next.shadowMul).toFixed(3)}|${Number(next.trailMul).toFixed(3)}|${Number(next.reflectionMul).toFixed(3)}|${Number(next.noteSpriteTierCount||3)}|${next.holdGlowEnabled?1:0}`;
        if (this._lastQSig === sig) { this._q = next; return; }
        this._q = next;
        this._lastQSig = sig;
        this._invalidateCaches(false);
    }

    setBeatPulse(pulse) { this._pulse = Object.assign({ scale: 1, alphaBoost: 0 }, pulse || {}); }
    setFlowBoost(v01) { this._flowBoost01 = Math.max(0, Math.min(1, v01||0)); }
    setFeverTheme(v01) { this._feverTheme = Math.max(0, Math.min(1, v01||0)); }

    addLaneFlash(dir, label) {
        const intensity = (window.EDMSettings && typeof window.EDMSettings.flashIntensity === 'function')
            ? window.EDMSettings.flashIntensity() : 'high';
        if (intensity === 'off') return;
        const now = window.EDMUtils.now();
        const dur = 180;
        this._laneFlashes.push({ dir, label, start: now, duration: dur });
        if (this._laneFlashes.length > 32) this._laneFlashes.shift();
    }

    _invalidateCaches(geometryChanged) {
        this._staticLayer.valid = false;
        if (window.EDMNoteCaches) {
            window.EDMNoteCaches.buildGradients(this);
            window.EDMNoteCaches.buildStrips(this);
            window.EDMNoteCaches.buildVignettes(this);
            window.EDMNoteCaches.buildNoteSprites(this);
        }
        if (geometryChanged) {
            this._staticLayer.canvas = this._makeOff(this.canvas.width, this.canvas.height);
            this._staticLayer.ctx = this._staticLayer.canvas.getContext('2d');
        }
    }

    _rebuildStaticLayer() {
        if (window.EDMNoteCaches && window.EDMNoteCaches.rebuildStaticLayer) {
            window.EDMNoteCaches.rebuildStaticLayer(this);
        } else {
            this._staticLayer.valid = true;
        }
    }
}
window.EDMNoteRenderer = EDMNoteRenderer;

// Safe fallbacks: ensure methods exist even if prototype extensions haven't loaded yet
(function(){
  if (!window.EDMNoteRenderer) return;
  const P = window.EDMNoteRenderer.prototype;
  if (typeof P.renderNoteLanes !== 'function') {
    P.renderNoteLanes = function(){
      // Minimal fallback: draw static layer and basic fever/reflection overlays if available
      if (!this._staticLayer.valid) this._rebuildStaticLayer();
      try { this.ctx.drawImage(this._staticLayer.canvas, 0, 0); } catch(_) {}
    };
  }
  if (typeof P.renderTargets !== 'function') {
    P.renderTargets = function(arrowDirs, activeKeyMap, noteLaneX, yEnd){
      // Minimal fallback: draw pressed variant if cache exists
      const ctx = this.ctx;
      const r = Math.max(0.055 * Math.min(this.canvas.width, this.canvas.height), 28) * (this._pulse && this._pulse.scale || 1);
      for (let i=0;i<arrowDirs.length;i++){
        const dir = arrowDirs[i];
        if (!activeKeyMap || !activeKeyMap[dir]) continue;
        const x = noteLaneX[dir];
        const y = yEnd;
        const imgObj = (window.EDMNoteCaches && window.EDMNoteCachesSprites && window.EDMNoteCachesSprites.get) ? window.EDMNoteCachesSprites.get(this, dir, r) : null;
        const img = imgObj ? imgObj.pressed : null;
        if (img){
          const w = r*2, h = r*2;
          try { ctx.drawImage(img, x - w/2, y - h/2, w, h); } catch(_) {}
        }
      }
    };
  }
  if (typeof P.renderNotes !== 'function') {
    let warned = false;
    P.renderNotes = function(notes, currentSongTime, fallTime, startIdx){
      if (!warned) { warned = true; try { console.warn('[EDMNoteRenderer] Using fallback renderNotes (modules not attached).'); } catch(_){} }
      if (!Array.isArray(notes) || !notes.length) return;
      const ctx = this.ctx;
      const canvas = this.canvas;
      const r = Math.max(0.04 * Math.min(canvas.width, canvas.height), 18);
      const topCull = -r * 2;
      const bottomCull = canvas.height + r * 2;
      const ft = (Number.isFinite(fallTime) && fallTime > 0) ? fallTime : 1.0;

      // PASS 1: Draw hold bodies (so heads render on top)
      for (let i = (startIdx|0); i < notes.length; i++){
        const n = notes[i];
        if (!n || !n.dir || typeof n.getY !== 'function') continue;
        if (n.judged && !n.hit) continue;
        if (n.type !== 'hold') continue;
        const yHead = n.getY(currentSongTime, ft);
        const yTail = (typeof n.getTailY === 'function') ? n.getTailY(currentSongTime, ft) : yHead;
        const yMin = Math.min(yHead, yTail);
        const yMax = Math.max(yHead, yTail);
        if (yMax < topCull) continue;
        if (yMin > bottomCull) break;
        const x = n.x; if (!Number.isFinite(x)) continue;
        const w = Math.max(10, r * 0.9);
        const h = Math.max(2, (yMax - yMin));
        ctx.save();
        // Subtle neon translucent body
        const colors = { left:'rgba(255,64,129,0.45)', down:'rgba(0,188,212,0.45)', up:'rgba(76,175,80,0.45)', right:'rgba(255,152,0,0.45)' };
        ctx.fillStyle = colors[n.dir] || 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        const rx = Math.min(w*0.5, 8);
        const x0 = x - w/2, y0 = yMin, x1 = x + w/2, y1 = yMin + h;
        // Rounded-rect body
        ctx.moveTo(x0+rx, y0);
        ctx.lineTo(x1-rx, y0);
        ctx.quadraticCurveTo(x1, y0, x1, y0+rx);
        ctx.lineTo(x1, y1-rx);
        ctx.quadraticCurveTo(x1, y1, x1-rx, y1);
        ctx.lineTo(x0+rx, y1);
        ctx.quadraticCurveTo(x0, y1, x0, y1-rx);
        ctx.lineTo(x0, y0+rx);
        ctx.quadraticCurveTo(x0, y0, x0+rx, y0);
        ctx.closePath();
        ctx.fill();
        // Tail cap accent
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x - w*0.35, yTail - 2, w*0.7, 4);
        ctx.restore();
      }

      // PASS 2: Draw heads (taps and hold heads)
      for (let i = (startIdx|0); i < notes.length; i++){
        const n = notes[i];
        if (!n || !n.dir || typeof n.getY !== 'function') continue;
        if (n.judged && !n.hit) continue;
        const y = n.getY(currentSongTime, ft);
        if (y < topCull) continue;
        if (y > bottomCull) break;
        const x = n.x;
        if (!Number.isFinite(x)) continue;
        // Draw a minimal vector note (reuses drawer if present)
        if (window.EDMNoteDrawers && typeof window.EDMNoteDrawers.drawNote === 'function') {
          try { window.EDMNoteDrawers.drawNote(ctx, this, x, y, r, n.dir, !!n.hit); } catch(_){}
        } else {
          // Simple colored disc + arrow
          ctx.save();
          const colors = { left:'#ff4081', down:'#00bcd4', up:'#4caf50', right:'#ff9800' };
          const color = colors[n.dir] || '#ffffff';
          ctx.globalAlpha = n.hit ? 0.8 : 1.0;
          ctx.fillStyle = color;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
          ctx.translate(x, y);
          const ang = (n.dir==='left')?-Math.PI/2 : (n.dir==='down')?Math.PI : (n.dir==='right')?Math.PI/2 : 0;
          ctx.rotate(ang);
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.7);
          ctx.lineTo(r * 0.4, r * 0.1);
          ctx.lineTo(r * 0.15, r * 0.1);
          ctx.lineTo(r * 0.15, r * 0.6);
          ctx.lineTo(-r * 0.15, r * 0.6);
          ctx.lineTo(-r * 0.15, r * 0.1);
          ctx.lineTo(-r * 0.4, r * 0.1);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
    };
  }
})();