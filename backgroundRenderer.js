class EDMBackgroundRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.bgAnimTime = 0;

        this._q = { shadowMul: 1, bgFps: 12, djFps: 8 };

        this._flowBoost01 = 0;
        this._feverTheme = 0;

        this.bgFrameUrls = [
            "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/frame_1_1758086688422.png",
            "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/frame_3_1758086796569.png",
            "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/frame_6_1758087311748.png"
        ];
        this.bgFrames = [];
        this.bgFramesLoaded = false;
        this.bgFrameIdx = 0;
        this.bgFrameTimer = 0;
        this.bgFrameDuration = 1000 / 12;
        this._bgBPMMode = null;
        this._preloadBGFrames();
        this._bgBitmaps = null;

        this.djFrameUrls = [
            "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/dj_1_1758091574935.png",
            "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/dj_2_1758091599792.png",
            "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/dj_3_1758091620385.png",
            "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/dj_4_1758091648844.png"
        ];
        this.djFrames = [];
        this.djFramesLoaded = false;
        this.djFrameIdx = 0;
        this.djFrameTimer = 0;
        this.djFrameDuration = 1000 / 8;
        this._preloadDJFrames();
        this._djBitmaps = null;

        this._djRenderSkip = 0;
    }

    setQualitySettings(settings) {
        this._q = Object.assign({ shadowMul: 1, bgFps: 12, djFps: 8 }, settings || {});
        if (this._q.bgFps) this.bgFrameDuration = 1000 / this._q.bgFps;
        if (this._q.djFps) this.djFrameDuration = 1000 / this._q.djFps;
        try {
            const s = Number(this._q.shadowMul || 0);
            this.ctx.imageSmoothingQuality = (s === 0) ? 'low' : (s < 0.85 ? 'medium' : 'high');
        } catch(_) {}
    }

    setBGBitmaps(bitmaps) { this._bgBitmaps = Array.isArray(bitmaps) ? bitmaps : null; this.bgFramesLoaded = !!(this._bgBitmaps && this._bgBitmaps.length); }
    setDJBitmaps(bitmaps) { this._djBitmaps = Array.isArray(bitmaps) ? bitmaps : null; this.djFramesLoaded = !!(this._djBitmaps && this._djBitmaps.length); }

    setFlowBoost(v01) { this._flowBoost01 = Math.max(0, Math.min(1, v01||0)); }
    setFeverTheme(v01) { this._feverTheme = Math.max(0, Math.min(1, v01||0)); }

    _preloadBGFrames() {
        let loaded = 0;
        this.bgFrames = [];
        for (let i = 0; i < this.bgFrameUrls.length; ++i) {
            const img = new window.Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => { loaded++; if (loaded === this.bgFrameUrls.length) this.bgFramesLoaded = true; };
            img.onerror = () => { loaded++; if (loaded === this.bgFrameUrls.length) this.bgFramesLoaded = true; };
            img.src = this.bgFrameUrls[i];
            this.bgFrames.push(img);
        }
    }

    _preloadDJFrames() {
        let loaded = 0;
        this.djFrames = [];
        for (let i = 0; i < this.djFrameUrls.length; ++i) {
            const img = new window.Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => { loaded++; if (loaded === this.djFrameUrls.length) this.djFramesLoaded = true; };
            img.onerror = () => { loaded++; if (loaded === this.djFrameUrls.length) this.djFramesLoaded = true; };
            img.src = this.djFrameUrls[i];
            this.djFrames.push(img);
        }
    }

    setBPM(bpm, startTime = null) {
        if (typeof bpm === "number" && bpm > 0) {
            this._bgBPMMode = { bpm: bpm, frames: this._bgFrameCount(), startTime: (startTime !== null) ? startTime : performance.now() };
        } else {
            this._bgBPMMode = null;
        }
    }

    _bgFrameCount() {
        const bitmaps = this._bgBitmaps; const imgs = this.bgFrames;
        return (bitmaps && bitmaps.length) ? bitmaps.length : (imgs ? imgs.length : 0);
    }

    _bgFrameAt(i) {
        const bitmaps = this._bgBitmaps; const imgs = this.bgFrames;
        return (bitmaps && bitmaps.length) ? bitmaps[i] : imgs[i];
    }

    renderBG(songTimeSec = null) {
        const ctx = this.ctx;
        const tierLow = (this._q.shadowMul || 1) <= 0.0;
        ctx.save();
        ctx.imageSmoothingEnabled = !tierLow;
        const framesLen = this._bgFrameCount();
        if (framesLen > 0) {
            if (this._bgBPMMode && this._bgBPMMode.bpm && this._bgBPMMode.frames) {
                let frameIdx;
                if (typeof songTimeSec === 'number') {
                    const beatDurationSec = 60 / this._bgBPMMode.bpm;
                    const beatFrac = (songTimeSec % beatDurationSec) / beatDurationSec;
                    const framesPerBeat = this._bgBPMMode.frames;
                    frameIdx = Math.floor(beatFrac * framesPerBeat);
                    if (frameIdx >= framesPerBeat) frameIdx = framesPerBeat - 1;
                } else {
                    const now = performance.now();
                    const elapsed = now - this._bgBPMMode.startTime;
                    const beatDurationMs = 60000 / this._bgBPMMode.bpm;
                    const framesPerBeat = this._bgBPMMode.frames;
                    const beatFrac = (elapsed % beatDurationMs) / beatDurationMs;
                    frameIdx = Math.floor(beatFrac * framesPerBeat);
                    if (frameIdx >= framesPerBeat) frameIdx = framesPerBeat - 1;
                }
                this.bgFrameIdx = frameIdx;
                const img = this._bgFrameAt(this.bgFrameIdx);
                ctx.globalAlpha = 1;
                ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
                window.EDMBackgroundHelpers.applyThemeOverlay(this, ctx);
                ctx.restore();
                this.renderDJ();
                return;
            }
            if (!this._lastBGDrawTime) this._lastBGDrawTime = performance.now();
            const now = performance.now();
            const elapsed = now - this._lastBGDrawTime;
            this.bgFrameTimer += elapsed;
            if (this.bgFrameTimer >= this.bgFrameDuration) {
                const framesToAdvance = Math.floor(this.bgFrameTimer / this.bgFrameDuration);
                this.bgFrameIdx = (this.bgFrameIdx + framesToAdvance) % framesLen;
                this.bgFrameTimer = this.bgFrameTimer % this.bgFrameDuration;
            }
            this._lastBGDrawTime = now;
            const img = this._bgFrameAt(this.bgFrameIdx);
            ctx.globalAlpha = 1;
            ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
        } else {
            this.bgAnimTime += 0.015;
            const g = ctx.createLinearGradient(
                this.canvas.width/2 + 160*Math.sin(this.bgAnimTime*0.6),
                0,
                this.canvas.width/2 + 160*Math.cos(this.bgAnimTime*0.8),
                this.canvas.height
            );
            g.addColorStop(0, '#00f2fe');
            g.addColorStop(0.25, '#7209b7');
            g.addColorStop(0.55, '#f72585');
            g.addColorStop(0.8, '#ffe066');
            g.addColorStop(1, '#231942');
            ctx.fillStyle = g;
            ctx.fillRect(0,0,this.canvas.width,this.canvas.height);
        }
        window.EDMBackgroundHelpers.applyThemeOverlay(this, ctx);
        ctx.restore();
        this.renderDJ();
    }

    renderDJ() {
        const tierLowAggressive = (this._q.shadowMul || 0) === 0;
        if (!this.djFramesLoaded || this._djRenderDisabled() || tierLowAggressive) return;
        const ctx = this.ctx;
        if (!this._lastDJDrawTime) this._lastDJDrawTime = performance.now();
        const now = performance.now();
        const elapsed = now - this._lastDJDrawTime;
        this.djFrameTimer += elapsed;
        if (this.djFrameTimer >= this.djFrameDuration) {
            const framesToAdvance = Math.floor(this.djFrameTimer / this.djFrameDuration);
            this.djFrameIdx = (this.djFrameIdx + framesToAdvance) % this._djFrameCount();
            this.djFrameTimer = this.djFrameTimer % this.djFrameDuration;
        }
        this._lastDJDrawTime = now;

        if ((this._q.shadowMul || 1) < 0.7 && (this._djRenderSkip = (this._djRenderSkip+1)%3) !== 0) return;

        const img = this._djFrameAt(this.djFrameIdx);
        const maxH = this.canvas.height * 0.32;
        const maxW = this.canvas.width * 0.19;
        let drawW = maxW, drawH = maxH;
        if (img.width && img.height) {
            const aspect = img.width / img.height;
            if (drawW / aspect > drawH) { drawW = drawH * aspect; } else { drawH = drawW / aspect; }
        }
        const x = this.canvas.width * 0.08;
        const y = (this.canvas.height - drawH) / 2;

        ctx.save();
        ctx.globalAlpha = 1;
        ctx.imageSmoothingEnabled = (this._q.shadowMul || 1) > 0.0;
        ctx.drawImage(img, x, y, drawW, drawH);
        ctx.restore();
    }

    _djFrameCount() { const b = this._djBitmaps; const i = this.djFrames; return (b && b.length) ? b.length : (i ? i.length : 0); }
    _djFrameAt(idx) { const b = this._djBitmaps; const i = this.djFrames; return (b && b.length) ? b[idx] : i[idx]; }
    _djRenderDisabled() { return !this.djFramesLoaded || this._djFrameCount() === 0; }
}
window.EDMBackgroundRenderer = EDMBackgroundRenderer;