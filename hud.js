class EDMHUD {
    constructor() {
        this._q = { hudGlowMul: 1 };
        // Offscreen caches for HUD text blocks
        this._cache = {
            left: { cv: (window.EDMNoteHelpers ? window.EDMNoteHelpers.makeOff() : document.createElement('canvas')), ctx: null, key: '' },
            right: { cv: (window.EDMNoteHelpers ? window.EDMNoteHelpers.makeOff() : document.createElement('canvas')), ctx: null, key: '' },
            center: { cv: (window.EDMNoteHelpers ? window.EDMNoteHelpers.makeOff() : document.createElement('canvas')), ctx: null, key: '' }
        };
        this._cache.left.ctx = this._cache.left.cv.getContext('2d');
        this._cache.right.ctx = this._cache.right.cv.getContext('2d');
        this._cache.center.ctx = this._cache.center.cv.getContext('2d');
        // Track last layout to avoid unnecessary resizes
        this._lastLayout = { w: 0, h: 0, base: 0, padX: 0, padY: 0 };
    }
    
    setQualitySettings(settings) {
        this._q = Object.assign({ hudGlowMul: 1 }, settings || {});
    }

    _updateCaches(layout, scoreManager, levelData) {
        const glowMul = (this._q.hudGlowMul || 1);
        const { w, h, base, padX, padY } = layout;
        // Left text cache: Level name + BPM
        const leftText = `Level: ${levelData ? levelData.name : ''} ${levelData && levelData.bpm ? `(BPM ${levelData.bpm})` : ''}`;
        if (this._cache.left.key !== leftText || this._lastLayout.base !== base) {
            const cv = this._cache.left.cv, c = this._cache.left.ctx;
            const textW = Math.ceil(base * (leftText.length * 0.62 + 4));
            const textH = Math.ceil(base * 1.6);
            if (cv.width !== textW || cv.height !== textH) { cv.width = textW; cv.height = textH; }
            c.clearRect(0,0,cv.width,cv.height);
            c.font = `900 ${base}px Orbitron, Arial, sans-serif`;
            c.textAlign = 'left';
            c.textBaseline = 'alphabetic';
            c.fillStyle = '#ffe066';
            c.shadowColor = '#f72585';
            c.shadowBlur = base * 0.6 * glowMul;
            c.lineWidth = Math.max(1, Math.round(base * 0.08));
            c.strokeStyle = 'rgba(0,0,0,0.35)';
            c.strokeText(leftText, 0, base);
            c.fillText(leftText, 0, base);
            this._cache.left.key = leftText;
        }
        // Right text cache: Score + Accuracy
        const score = scoreManager.getScore ? scoreManager.getScore() : 0;
        const acc = scoreManager.getAccuracy ? Math.round(scoreManager.getAccuracy()) : null;
        const rightText = `Score: ${score}${acc!=null?`  •  Acc: ${acc}%`:''}`;
        if (this._cache.right.key !== rightText || this._lastLayout.base !== base) {
            const cv = this._cache.right.cv, c = this._cache.right.ctx;
            const textW = Math.ceil(base * (rightText.length * 0.62 + 4));
            const textH = Math.ceil(base * 1.6);
            if (cv.width !== textW || cv.height !== textH) { cv.width = textW; cv.height = textH; }
            c.clearRect(0,0,cv.width,cv.height);
            c.font = `900 ${base}px Orbitron, Arial, sans-serif`;
            c.textAlign = 'right';
            c.textBaseline = 'alphabetic';
            c.fillStyle = '#00f2fe';
            c.shadowColor = '#7209b7';
            c.shadowBlur = base * 0.6 * glowMul;
            c.strokeStyle = 'rgba(0,0,0,0.35)';
            c.lineWidth = Math.max(1, Math.round(base * 0.08));
            c.strokeText(rightText, cv.width, base);
            c.fillText(rightText, cv.width, base);
            this._cache.right.key = rightText;
        }
        // Center text cache: Combo + Multiplier
        const mult = scoreManager.getMultiplier ? scoreManager.getMultiplier() : 1;
        const combo = scoreManager.getCombo ? scoreManager.getCombo() : 0;
        const comboText = combo > 0 ? `Combo: ${combo}x  (×${mult})` : 'Combo: 0x';
        if (this._cache.center.key !== comboText || this._lastLayout.base !== base) {
            const cv = this._cache.center.cv, c = this._cache.center.ctx;
            const textW = Math.ceil(base * (comboText.length * 0.62 + 4));
            const textH = Math.ceil(base * 1.6);
            if (cv.width !== textW || cv.height !== textH) { cv.width = textW; cv.height = textH; }
            c.clearRect(0,0,cv.width,cv.height);
            c.font = `900 ${base}px Orbitron, Arial, sans-serif`;
            c.textAlign = 'center';
            c.textBaseline = 'alphabetic';
            c.fillStyle = '#f72585';
            c.shadowColor = '#ffe066';
            c.shadowBlur = base * 0.6 * glowMul;
            c.strokeStyle = 'rgba(0,0,0,0.35)';
            c.lineWidth = Math.max(1, Math.round(base * 0.08));
            c.strokeText(comboText, Math.ceil(cv.width/2), base);
            c.fillText(comboText, Math.ceil(cv.width/2), base);
            this._cache.center.key = comboText;
        }
        this._lastLayout = { w, h, base, padX, padY };
    }

    render(ctx, scoreManager, levelData) {
        // Proportional font size with sensible clamps for readability
        const h = ctx.canvas.height;
        const w = ctx.canvas.width;
        const base = Math.max(20, Math.min(48, Math.round(h * 0.045)));
        const padX = Math.max(10, Math.round(w * 0.014));
        const padY = Math.max(10, Math.round(h * 0.016));
        const glowMul = (this._q.hudGlowMul || 1);

        // Build/refresh caches only when content or size changes
        this._updateCaches({ w, h, base, padX, padY }, scoreManager, levelData);

        ctx.save();
        ctx.globalAlpha = 1.0;
        ctx.textBaseline = 'alphabetic';

        // LEFT: Level + BPM (blit cache)
        const leftCV = this._cache.left.cv;
        ctx.drawImage(leftCV, padX, padY);

        // RIGHT: Score + Acc (align right by positioning from right edge)
        const rightCV = this._cache.right.cv;
        ctx.drawImage(rightCV, w - padX - rightCV.width, padY);

        // CENTER: Combo line (blit cache)
        const centerCV = this._cache.center.cv;
        const centerY = padY + base;
        ctx.drawImage(centerCV, Math.round((w - centerCV.width)/2), Math.round(centerY - base));

        // Flow meter below combo (dynamic fill only)
        if (scoreManager && typeof scoreManager.getFlowPercent === 'function') {
            const pct = scoreManager.getFlowPercent();
            const fever = scoreManager.isFeverActive && scoreManager.isFeverActive();
            const barW = Math.min(Math.max(w * 0.38, 260), w - padX * 2);
            const barH = Math.max(8, Math.round(h * 0.012));
            const x = (w - barW) / 2;
            const y = centerY + Math.max(10, Math.round(h * 0.012));
            ctx.save();
            // Frame
            ctx.strokeStyle = fever ? '#ffd166' : '#7b2cbf';
            ctx.lineWidth = Math.max(2, Math.round(barH * 0.18));
            ctx.shadowColor = fever ? '#ffd166' : '#7b2cbf';
            ctx.shadowBlur = barH * 1.1 * glowMul;
            ctx.globalAlpha = 0.95;
            ctx.strokeRect(x, y, barW, barH);
            // Fill gradient
            if (!this._flowGradCache || this._flowGradCache.w !== barW || this._flowGradCache.h !== barH) {
                const grad = ctx.createLinearGradient(x, y, x + barW, y);
                grad.addColorStop(0, '#3afca8');
                grad.addColorStop(0.5, '#00f2fe');
                grad.addColorStop(1, '#ffe066');
                this._flowGradCache = { grad, w: barW, h: barH };
            }
            ctx.fillStyle = this._flowGradCache.grad;
            ctx.globalAlpha = 0.85;
            ctx.fillRect(x + 2, y + 2, Math.max(0, (barW - 4) * (pct / 100)), Math.max(0, barH - 4));
            // Fever label
            if (fever) {
                const fs = Math.max(14, Math.round(h * 0.022));
                ctx.font = `900 ${fs}px Orbitron, Arial, sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillStyle = '#ffd166';
                ctx.shadowColor = '#ffd166';
                ctx.shadowBlur = fs * 0.75 * glowMul;
                ctx.globalAlpha = 1;
                ctx.fillText('FEVER!', w / 2, y - Math.max(6, Math.round(h * 0.008)));
            }
            ctx.restore();
        }

        ctx.restore();
    }
}
window.EDMHUD = EDMHUD;