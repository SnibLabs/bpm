class EDMQualityManager {
  constructor() {
    this.tier = 'high';
    this.samples = new Array(180).fill(16.67);
    this.index = 0;
    this.sampleCount = 0;
    this.lastTs = null;

    const qs = window.EDMQualityTierSettings || { dprScaleByTier: { high:1, medium:0.88, low:0.75 }, settingsByTier: {} };
    this._dprScaleByTier = Object.assign({ high:1, medium:0.88, low:0.75 }, qs.dprScaleByTier || {});
    this._settingsByTier = Object.assign({}, qs.settingsByTier || {});

    this._fineScale = 1.0; this._fineMin = 0.85; this._fineMax = 1.10;
    this._fineWindowMs = 1500; this._lastFineAdjustAt = 0; this._adjustIntervalMs = 1000;

    this._hqPlusActive = false; this._hqPlusTarget = 1.12; this._hqPlusMinFps = 62; this._hqPlusSustainMs = 4000; this._hqPlusTimerMs = 0; this._dropExitFps = 60;

    this._pendingScaleChange = false; this._lastNotifiedScale = this._dprScaleByTier[this.tier] || 1.0;
    
    // GAMEPLAY LOCK: Prevent quality changes during active gameplay
    this._gameplayLocked = false;
    this._lockedTier = null;
    this._lockedScale = null;
  }

  // Lock quality settings during gameplay to prevent timing disruptions
  lockForGameplay() {
    this._gameplayLocked = true;
    this._lockedTier = this.tier || 'high';
    const sc = this.getDprScale();
    // Ensure we always store a finite numeric scale
    this._lockedScale = (typeof sc === 'number' && isFinite(sc) && sc > 0) ? sc : 1.0;
    try { console.log('[Quality] Locked for gameplay at tier:', this._lockedTier, 'scale:', Number(this._lockedScale).toFixed(3)); } catch(_) { console.log('[Quality] Locked for gameplay'); }
  }

  // Unlock quality changes when not in active gameplay
  unlockFromGameplay() {
    this._gameplayLocked = false;
    this._lockedTier = null;
    this._lockedScale = null;
    try { console.log('[Quality] Unlocked from gameplay'); } catch(_) {}
  }

  beginFrame(ts) {
    if (this.lastTs != null) {
      const dt = ts - this.lastTs;
      this.samples[this.index] = dt;
      this.index = (this.index + 1) % this.samples.length;
      if (this.sampleCount < this.samples.length) this.sampleCount++;
    }
    this.lastTs = ts;
  }

  endFrame() {
    if (this.sampleCount < 30) return;
    
    // SKIP QUALITY ADJUSTMENTS DURING GAMEPLAY
    if (this._gameplayLocked) {
      return;
    }

    const U = window.EDMQualityInternals.utils;
    const H = window.EDMQualityInternals.hysteresis;
    const HQ = window.EDMQualityInternals.hqPlus;
    const F = window.EDMQualityInternals.fineScale;

    const now = performance.now();
    const avgMs = U.avgMsOver(this, this._fineWindowMs);
    const fps = 1000 / (avgMs || 16.67);

    const prevTier = this.tier;
    this.tier = H.chooseTier(this.tier, fps);
    if (this.tier !== prevTier) { this._hqPlusActive = false; this._fineScale = 1.0; this._markScaleDirty(); }

    HQ.updateHQPlus(this, fps);
    F.adjustFineScale(this, fps, now);
  }

  _markScaleDirty() {
    // Don't mark scale changes during gameplay lock
    if (this._gameplayLocked) return;
    
    const base = this._dprScaleByTier[this.tier] || 1.0;
    const combined = base * this._fineScale;
    if (Math.abs(combined - this._lastNotifiedScale) / (this._lastNotifiedScale || 1.0) > 0.05) {
      this._pendingScaleChange = true;
      this._lastNotifiedScale = combined;
    }
  }

  getTier() { 
    return this._gameplayLocked ? (this._lockedTier || this.tier) : this.tier; 
  }
  
  getSettings() {
    const activeTier = this.getTier();
    const base = this._settingsByTier[activeTier];
    if (!base) return null;
    const s = Object.assign({}, base);
    if (activeTier === 'high' && this._hqPlusActive && !this._gameplayLocked) { 
      s.noteSpriteTierCount = Math.min(4, (s.noteSpriteTierCount || 3) + 1); 
    }
    return s;
  }
  
  getDprScale() { 
    if (this._gameplayLocked && this._lockedScale != null) {
      return this._lockedScale;
    }
    const base = (this._dprScaleByTier[this.tier] || 1.0);
    const scale = base * (this._fineScale || 1.0);
    return (typeof scale === 'number' && isFinite(scale) && scale > 0) ? scale : 1.0; 
  }

  consumeScaleChangeFlag() { 
    // No scale changes during gameplay
    if (this._gameplayLocked) return false;
    
    if (this._pendingScaleChange) { 
      this._pendingScaleChange = false; 
      return true; 
    } 
    return false; 
  }

  performanceHint() {
    const U = window.EDMQualityInternals.utils;
    const avgMs1s = U.avgMsOver(this, 1000);
    const fps = 1000 / (avgMs1s || 16.67);
    return { fps, sustainedBelow52For1s: fps < 52 };
  }
}
window.EDMQualityManager = EDMQualityManager;