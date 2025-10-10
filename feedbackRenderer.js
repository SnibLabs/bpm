class EDMFeedbackRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');

        this.perfectImageUrl = "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/perfect_1758088620582.png";
        this.perfectImage = new window.Image();
        this.perfectImageLoaded = false;
        this.perfectImage.onload = () => { this.perfectImageLoaded = true; };
        this.perfectImage.onerror = () => { this.perfectImageLoaded = false; };
        this.perfectImage.src = this.perfectImageUrl;

        this.greatImageUrl = "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/great_1758089633793.png";
        this.greatImage = new window.Image();
        this.greatImageLoaded = false;
        this.greatImage.onload = () => { this.greatImageLoaded = true; };
        this.greatImage.onerror = () => { this.greatImageLoaded = false; };
        this.greatImage.src = this.greatImageUrl;

        this.goodImageUrl = "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/good_1758090128628.png";
        this.goodImage = new window.Image();
        this.goodImageLoaded = false;
        this.goodImage.onload = () => { this.goodImageLoaded = true; };
        this.goodImage.onerror = () => { this.goodImageLoaded = false; };
        this.goodImage.src = this.goodImageUrl;

        this.okImageUrl = "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/ok_1758090548467.png";
        this.okImage = new window.Image();
        this.okImageLoaded = false;
        this.okImage.onload = () => { this.okImageLoaded = true; };
        this.okImage.onerror = () => { this.okImageLoaded = false; };
        this.okImage.src = this.okImageUrl;

        this.missImageUrl = "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/Miss_1758090581124.png";
        this.missImage = new window.Image();
        this.missImageLoaded = false;
        this.missImage.onload = () => { this.missImageLoaded = true; };
        this.missImage.onerror = () => { this.missImageLoaded = false; };
        this.missImage.src = this.missImageUrl;

        this._judgementBitmaps = { PERFECT:null, GREAT:null, GOOD:null, OK:null, MISS:null };

        this._q = { shadowMul: 1 };

        this._centerFlashes = [];
        this._flashCooldownMs = (window.EDMSettings && typeof window.EDMSettings.flashCooldownMs === 'function') ? window.EDMSettings.flashCooldownMs() : 70;
        this._lastFlashAt = 0;

        this._ringSprite = null;
        this._ringSpritesByDir = {};
        this._lastRingKey = '';
    }

    setQualitySettings(settings) {
        this._q = Object.assign({ shadowMul: 1 }, settings || {});
        this._ringSprite = null;
        this._ringSpritesByDir = {};
        this._lastRingKey = '';
        try {
            const s = Number(this._q.shadowMul || 0);
            this.ctx.imageSmoothingQuality = (s === 0) ? 'low' : (s < 0.85 ? 'medium' : 'high');
        } catch(_) {}
    }

    setJudgementBitmaps(map) { this._judgementBitmaps = Object.assign({ PERFECT:null, GREAT:null, GOOD:null, OK:null, MISS:null }, map || {}); }

    addCenterFlash(label, dir = null) {
        const now = window.EDMUtils.now();
        const intensity = (window.EDMSettings && typeof window.EDMSettings.flashIntensity === 'function')
            ? window.EDMSettings.flashIntensity() : 'high';
        if (intensity === 'off') return;
        this._flashCooldownMs = (window.EDMSettings && typeof window.EDMSettings.flashCooldownMs === 'function') ? window.EDMSettings.flashCooldownMs() : this._flashCooldownMs;
        if (now - this._lastFlashAt < this._flashCooldownMs) return;
        this._lastFlashAt = now;

        const duration = 420;
        this._centerFlashes.push({ label, dir, start: now, duration });
        if (this._centerFlashes.length > 16) this._centerFlashes.shift();
    }

    renderCenterFlash() {
        if (!this._centerFlashes.length) return;
        const now = window.EDMUtils.now();
        const ctx = this.ctx;
        const cx = this.canvas.width / 2;
        const cy = this.canvas.height / 2;
        const maxR = Math.min(this.canvas.width, this.canvas.height) * 0.42;
        const minR = Math.min(this.canvas.width, this.canvas.height) * 0.06;

        const intensity = (window.EDMSettings && typeof window.EDMSettings.flashIntensity === 'function')
            ? window.EDMSettings.flashIntensity() : 'high';
        const mul = intensity === 'low' ? 0.5 : 1.0;
        const lowTier = (this._q.shadowMul || 0) === 0;

        if (lowTier) window.EDMFeedbackHelpers.ensureRingSprites(this);

        for (let i = this._centerFlashes.length - 1; i >= 0; i--) {
            const f = this._centerFlashes[i];
            const t = (now - f.start) / f.duration;
            if (t >= 1) { this._centerFlashes.splice(i, 1); continue; }
            const ease = 1 - Math.pow(1 - t, 2);
            const color = f.dir ? window.EDMUtils.arrowColor(f.dir) : window.EDMFeedbackHelpers.labelColor(f.label);

            const r = minR + (maxR - minR) * ease;
            const thickness = Math.max(2, (maxR - r) * 0.08);

            if (lowTier && (this._ringSprite || this._ringSpritesByDir)) {
                const img = f.dir ? this._ringSpritesByDir[f.dir] : this._ringSprite;
                if (img) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'screen';
                    ctx.globalAlpha = 0.7 * (1 - t) * mul;
                    const w = r*2 + thickness*3;
                    const h = w;
                    ctx.drawImage(img, cx - w/2, cy - h/2, w, h);
                    ctx.restore();
                    continue;
                }
            }

            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            ctx.lineWidth = thickness;
            ctx.strokeStyle = window.EDMFeedbackHelpers.rgba(color, 0.55 * (1 - t) * mul);
            ctx.shadowColor = color;
            const maxBlur = Math.max(6, r * 0.25);
            ctx.shadowBlur = Math.min(maxBlur, Math.max(6, r * 0.25) * (this._q.shadowMul || 1) * (0.85 + 0.15 * mul));
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();

            const bloomR = minR * (1 + 1.8 * (1 - t));
            const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, bloomR);
            g.addColorStop(0, window.EDMFeedbackHelpers.rgba(color, 0.35 * (1 - t) * mul));
            g.addColorStop(1, window.EDMFeedbackHelpers.rgba(color, 0));
            ctx.fillStyle = g;
            ctx.fillRect(cx - bloomR, cy - bloomR, bloomR * 2, bloomR * 2);

            if (f.label === 'PERFECT') {
                const r2 = r * 0.55;
                ctx.lineWidth = thickness * 0.7;
                ctx.strokeStyle = window.EDMFeedbackHelpers.rgba('#ffffff', 0.35 * (1 - t) * mul);
                ctx.beginPath();
                ctx.arc(cx, cy, r2, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    renderCombo(combo, x, y) {
        if (combo <= 1) return;
        const ctx = this.ctx;
        const fontSize = Math.max(0.06 * this.canvas.height, 28);
        ctx.save();
        ctx.font = `bold ${fontSize}px Arial`;
        ctx.textAlign = 'center';
        ctx.shadowColor = '#ffe066';
        ctx.shadowBlur = fontSize * 0.5 * (this._q.shadowMul || 1);
        ctx.fillStyle = '#ffe066';
        ctx.fillText(combo + 'x', x, y);
        ctx.restore();
    }

    renderFeedback(feedback, x, y) {
        if (!feedback) return;
        const ctx = this.ctx;
        const fontSize = Math.max(0.065 * this.canvas.height, 32);
        const lowTier = (this._q.shadowMul || 0) === 0;

        const bmp = this._judgementBitmaps[String(feedback||'').toUpperCase()];
        const drawSpriteCentered = (img, frameColor) => {
            const maxW = this.canvas.width * 0.33;
            const maxH = this.canvas.height * 0.25;
            const imgW = img.width;
            const imgH = img.height;
            let drawW = maxW, drawH = maxH;
            if (imgW && imgH) {
                const aspect = imgW / imgH;
                if (drawW / aspect > drawH) drawW = drawH * aspect; else drawH = drawW / aspect;
            }
            const drawX = this.canvas.width/2 - drawW/2;
            const drawY = this.canvas.height/2 - drawH/2;
            if (!lowTier) window.EDMFeedbackHelpers.drawFeedbackFrame(ctx, this._q, drawX, drawY, drawW, drawH, frameColor);
            ctx.save();
            ctx.globalAlpha = 1;
            if (!lowTier) {
                ctx.shadowColor = frameColor;
                const maxBlur = Math.max(drawW, drawH) * 0.18;
                ctx.shadowBlur = Math.min(maxBlur, Math.max(drawW, drawH) * 0.18 * (this._q.shadowMul || 1));
            }
            ctx.imageSmoothingEnabled = !lowTier;
            ctx.drawImage(img, drawX, drawY, drawW, drawH);
            ctx.restore();
        };

        if (bmp) return drawSpriteCentered(bmp, window.EDMFeedbackHelpers.labelColor(feedback));

        if (feedback === 'PERFECT' && this.perfectImageLoaded) return drawSpriteCentered(this.perfectImage, '#ffe066');
        if (feedback === 'GREAT' && this.greatImageLoaded)   return drawSpriteCentered(this.greatImage,   '#3afca8');
        if (feedback === 'GOOD' && this.goodImageLoaded)     return drawSpriteCentered(this.goodImage,    '#00f2fe');
        if (feedback === 'OK' && this.okImageLoaded)         return drawSpriteCentered(this.okImage,      '#fbbf24');
        if (feedback === 'MISS' && this.missImageLoaded)     return drawSpriteCentered(this.missImage,    '#f72585');

        ctx.save();
        ctx.font = `bold ${fontSize}px Arial`;
        ctx.textAlign = 'center';
        let color = window.EDMFeedbackHelpers.labelColor(feedback);
        if (!lowTier) {
            ctx.shadowColor = color;
            ctx.shadowBlur = fontSize * (this._q.shadowMul || 1);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = color;
        ctx.fillText(feedback, x, y);
        ctx.restore();
    }

    // Draws EARLY/LATE hint below targets, tinted by lane color. Matches renderer.renderTimingHint API.
    renderTimingHint(text, dir, x, y) {
        if (!text) return;
        const ctx = this.ctx;
        const lowTier = (this._q.shadowMul || 0) === 0;
        const color = window.EDMUtils && typeof window.EDMUtils.arrowColor === 'function'
            ? window.EDMUtils.arrowColor(dir)
            : '#ffffff';
        const fs = Math.max(18, Math.round(this.canvas.height * 0.045));
        ctx.save();
        ctx.font = `900 ${fs}px Orbitron, Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        if (!lowTier) {
            ctx.shadowColor = color;
            ctx.shadowBlur = fs * 0.45 * (this._q.shadowMul || 1);
        } else {
            ctx.shadowBlur = 0;
        }
        // Subtle outline for readability on busy backgrounds
        ctx.lineWidth = Math.max(1, Math.round(fs * 0.10));
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.strokeText(text, x, y);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
        ctx.restore();
    }
}
window.EDMFeedbackRenderer = EDMFeedbackRenderer;