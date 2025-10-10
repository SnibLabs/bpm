class EDMRenderer {
    constructor(canvas, noteLaneX, yStart, yEnd) {
        this.canvas = canvas;
        let ctx = null;
        try { ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }); } catch(_) { try { ctx = canvas.getContext('2d', { alpha: false }); } catch(_) {} }
        if (!ctx) ctx = canvas.getContext('2d');
        this.ctx = ctx;

        this.noteLaneX = noteLaneX;
        this.yStart = yStart;
        this.yEnd = yEnd;

        this._bg = new window.EDMBackgroundRenderer(canvas);
        this._notes = new window.EDMNoteRenderer(canvas);
        this._fx = new window.EDMFeedbackRenderer(canvas);

        this._quality = null;

        this._shakeT = 0;     // elapsed
        this._shakeDur = 0;   // duration
        this._shakeAmp = 0;   // pixels
        this._shakeSeed = 0;  // seed for pseudo-random

        this._flowBoost01 = 0;   // 0..1
        this._feverTheme = 0;    // 0 or 1

        // RENDER BATCHING: Cache render state to minimize context switches
        this._batchedRenderState = {
            beatPulse: null,
            flowBoost: 0,
            feverTheme: 0,
            qualitySettings: null
        };

        if (this._notes && typeof this._notes.setGeometry === 'function') {
            this._notes.setGeometry(this.noteLaneX, this.yStart, this.yEnd);
        }
    }

    setGeometry(noteLaneX, yStart, yEnd) {
        this.noteLaneX = noteLaneX;
        this.yStart = yStart;
        this.yEnd = yEnd;
        if (this._notes && typeof this._notes.setGeometry === 'function') {
            this._notes.setGeometry(this.noteLaneX, this.yStart, this.yEnd);
        }
    }

    // ImageBitmap injection for faster rendering
    setBGImageBitmaps(bitmaps) { if (this._bg && typeof this._bg.setBGBitmaps === 'function') this._bg.setBGBitmaps(bitmaps); }
    setDJImageBitmaps(bitmaps) { if (this._bg && typeof this._bg.setDJBitmaps === 'function') this._bg.setDJBitmaps(bitmaps); }
    setJudgementBitmaps(map) { if (this._fx && typeof this._fx.setJudgementBitmaps === 'function') this._fx.setJudgementBitmaps(map); }
    setArrowBitmaps(map) { if (this._notes && typeof this._notes.setArrowBitmaps === 'function') this._notes.setArrowBitmaps(map); }

    setBGAnimationBPM(bpm, startTime = null) { this._bg.setBPM(bpm, startTime); }
    renderBG(currentSongTimeSec = null) { this._bg.renderBG(currentSongTimeSec); }

    // BATCHED RENDERING: Combine multiple render calls into optimized batches
    renderGameplayFrame(gameData) {
        const { 
            notes, 
            currentSongTime, 
            fallTime, 
            startIdx, 
            activeKeyMap, 
            holdProgByDir,
            beatPulse,
            flowBoost,
            feverTheme
        } = gameData;

        // Apply batched state changes only when needed
        this._applyBatchedState(beatPulse, flowBoost, feverTheme);

        // Render in optimal order to minimize state changes
        this.renderNoteLanes();
        this.renderTargets(['left','down','up','right'], activeKeyMap, this.noteLaneX, this.yEnd, holdProgByDir);
        this.renderNotes(notes, currentSongTime, fallTime, startIdx);
        
        // Center flashes are rendered separately as they have different blend modes
        if (this._fx && typeof this._fx.renderCenterFlash === 'function') this._fx.renderCenterFlash();
    }

    _applyBatchedState(beatPulse, flowBoost, feverTheme) {
        let stateChanged = false;

        // Only update beat pulse if it changed significantly
        if (!this._batchedRenderState.beatPulse || 
            Math.abs(this._batchedRenderState.beatPulse.scale - beatPulse.scale) > 0.001 ||
            Math.abs(this._batchedRenderState.beatPulse.alphaBoost - beatPulse.alphaBoost) > 0.001) {
            this._batchedRenderState.beatPulse = beatPulse;
            if (this._notes && typeof this._notes.setBeatPulse === 'function') {
                this._notes.setBeatPulse(beatPulse);
            }
            stateChanged = true;
        }

        // Only update flow boost if changed
        if (Math.abs(this._batchedRenderState.flowBoost - flowBoost) > 0.001) {
            this._batchedRenderState.flowBoost = flowBoost;
            if (this._notes && typeof this._notes.setFlowBoost === 'function') this._notes.setFlowBoost(flowBoost);
            if (this._bg && typeof this._bg.setFlowBoost === 'function') this._bg.setFlowBoost(flowBoost);
            stateChanged = true;
        }

        // Only update fever theme if changed
        if (Math.abs(this._batchedRenderState.feverTheme - feverTheme) > 0.001) {
            this._batchedRenderState.feverTheme = feverTheme;
            if (this._bg && typeof this._bg.setFeverTheme === 'function') this._bg.setFeverTheme(feverTheme);
            if (this._notes && typeof this._notes.setFeverTheme === 'function') this._notes.setFeverTheme(feverTheme);
            stateChanged = true;
        }

        return stateChanged;
    }

    renderNoteLanes() { if (this._notes && typeof this._notes.renderNoteLanes === 'function') this._notes.renderNoteLanes(this.noteLaneX, this.yStart, this.yEnd); }
    renderTargets(arrowDirs, activeKeyMap, noteLaneX, yEnd, holdProgByDir) { if (this._notes && typeof this._notes.renderTargets === 'function') this._notes.renderTargets(arrowDirs, activeKeyMap, noteLaneX || this.noteLaneX, yEnd || this.yEnd, holdProgByDir); }
    renderNotes(notes, currentSongTime, fallTime, startIdx = 0) { if (this._notes && typeof this._notes.renderNotes === 'function') this._notes.renderNotes(notes, currentSongTime, fallTime, startIdx); }

    renderCombo(combo, x, y) { if (this._fx && typeof this._fx.renderCombo === 'function') this._fx.renderCombo(combo, x, y); }
    renderFeedback(feedback, x, y) { if (this._fx && typeof this._fx.renderFeedback === 'function') this._fx.renderFeedback(feedback, x, y); }
    renderTimingHint(text, dir, x, y) { if (this._fx && typeof this._fx.renderTimingHint === 'function') this._fx.renderTimingHint(text, dir, x, y); }

    triggerCenterFlash(label, dir = null) { if (this._fx && typeof this._fx.addCenterFlash === 'function') this._fx.addCenterFlash(label, dir); }
    renderCenterFlash() { if (this._fx && typeof this._fx.renderCenterFlash === 'function') this._fx.renderCenterFlash(); }

    triggerLaneFlash(dir, label) { if (this._notes && typeof this._notes.addLaneFlash === 'function') this._notes.addLaneFlash(dir, label); }

    setQualitySettings(settings) {
        if (this._batchedRenderState.qualitySettings === settings) return;
        this._batchedRenderState.qualitySettings = settings;
        this._quality = settings || null;
        
        // Map smoothing quality by tier hint: low->'low', medium->'medium', high->'high'
        const smq = this._deriveSmoothingQuality(this._quality);
        try { this.ctx.imageSmoothingQuality = smq; } catch(_) {}
        
        // Batch quality updates to all renderers
        if (this._bg && typeof this._bg.setQualitySettings === 'function') this._bg.setQualitySettings(this._quality);
        if (this._notes && typeof this._notes.setQualitySettings === 'function') this._notes.setQualitySettings(this._quality);
        if (this._fx && typeof this._fx.setQualitySettings === 'function') this._fx.setQualitySettings(this._quality);
    }

    _deriveSmoothingQuality(q) {
        if (!q) return 'medium';
        const s = Number(q.shadowMul || 0);
        if (s === 0) return 'low';
        if (s < 0.85) return 'medium';
        return 'high';
    }

    setBeatPulse(pulse) { 
        // This is now handled by batched rendering
        this._batchedRenderState.beatPulse = pulse;
    }

    setFlowBoost(v01) {
        this._flowBoost01 = Math.max(0, Math.min(1, v01 || 0));
        // This is now handled by batched rendering
        this._batchedRenderState.flowBoost = this._flowBoost01;
    }

    setFeverTheme(active01) {
        this._feverTheme = Math.max(0, Math.min(1, active01 || 0));
        // This is now handled by batched rendering
        this._batchedRenderState.feverTheme = this._feverTheme;
    }

    triggerMissShake() {
        const baseAmp = 2.0;
        const extraAmp = Math.random() * 1.0;
        this._shakeAmp = Math.min(3.0, baseAmp + extraAmp, (this._shakeAmp || 0) + 0.5);
        this._shakeDur = 0.12;
        this._shakeT = 0;
        this._shakeSeed = (Math.random() * 1000) | 0;
    }
    
    updateEffects(dt) {
        if (this._shakeDur > 0) {
            this._shakeT += dt;
            if (this._shakeT >= this._shakeDur) { this._shakeT = 0; this._shakeDur = 0; this._shakeAmp = 0; }
        }
    }
    
    getShakeOffset() {
        const shakeAllowed = (window.EDMSettings && typeof window.EDMSettings.cameraShakeEnabled === 'function') ? window.EDMSettings.cameraShakeEnabled() : true;
        if (!shakeAllowed) return { x: 0, y: 0 };
        if (this._shakeDur <= 0 || this._shakeAmp <= 0) return { x: 0, y: 0 };
        
        // OPTIMIZED SHAKE: Use more stable pseudo-random for smoother visuals
        const t = Math.min(1, this._shakeT / this._shakeDur);
        const falloff = Math.pow(1 - t, 2); // Smoother falloff curve
        const phase = this._shakeT * 60; // Reduced frequency for less jarring motion
        const k = Math.floor(phase) + this._shakeSeed;
        
        // Improved pseudo-random with better distribution
        const rnd = (n) => { 
            let x = ((n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; 
            return (x * 2 - 1) * 0.8; // Reduced amplitude for subtlety
        };
        
        const ax = this._shakeAmp * falloff * rnd(k + 17);
        const ay = this._shakeAmp * falloff * rnd(k + 31);
        return { x: ax, y: ay };
    }
}
window.EDMRenderer = EDMRenderer;