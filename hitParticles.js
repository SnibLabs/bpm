class EDMHitParticleSystem {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.active = [];
        this.maxParticles = 500;
        this._q = { particleMul: 1, shadowMul: 1, particleFrameBudget: 144 };
        this._pool = new window.EDMObjectPool(
            () => ({ x:0,y:0,vx:0,vy:0,life:0,t:0,size:1,color:'#fff',glow:0, dir:'up', label:'GOOD' }),
            (p) => { p.t = 0; },
            256
        );
        this._spriteCache = new Map();
        this._spriteBuckets = [6, 10, 14, 18];
        this._lastCanvasDims = { w: this.canvas.width, h: this.canvas.height };
    }

    onGeometryChange() {
        this._lastCanvasDims = { w: this.canvas.width, h: this.canvas.height };
        this._spriteCache.clear();
    }

    setQualitySettings(settings) {
        const mul = settings && typeof settings.particleMul === 'number' ? settings.particleMul : 1;
        const shadowMul = settings && typeof settings.shadowMul === 'number' ? settings.shadowMul : 1;
        const frameBudget = settings && typeof settings.particleFrameBudget === 'number' ? settings.particleFrameBudget : 144;
        this._q = { particleMul: Math.max(0.25, mul), shadowMul: shadowMul, particleFrameBudget: Math.max(60, frameBudget|0) };
        this.maxParticles = Math.floor(700 * this._q.particleMul + 200);
        if (this._pool && this._pool.available() < 200) {
            try { this._pool.warm(200); } catch(_) {}
        }
        if ((this._q.shadowMul || 0) === 0) this._spriteCache.clear();
    }

    clear() { this.active.length = 0; }

    spawnBurst(x, y, dir, label) {
        if (window.EDMHitEmitter) window.EDMHitEmitter.spawnBurst(this, x, y, dir, label);
    }

    update(dt) {
        if (this.active.length === 0) return;
        if (this._lastCanvasDims.w !== this.canvas.width || this._lastCanvasDims.h !== this.canvas.height) {
            this.onGeometryChange();
        }
        const drag = 2.8;
        const gravity = -0.2 * this.canvas.height;
        for (let i = this.active.length - 1; i >= 0; i--) {
            const p = this.active[i];
            p.t += dt;
            if (p.t >= p.life) { this._pool.release(p); this.active.splice(i, 1); continue; }
            p.vx *= Math.exp(-drag * dt);
            p.vy = (p.vy + gravity * dt) * Math.exp(-drag * dt);
            p.x += p.vx * dt;
            p.y += p.vy * dt;
        }
    }

    render(ctx = this.ctx) {
        if (this.active.length === 0) return;
        const prevComp = ctx.globalCompositeOperation;
        const prevAlpha = ctx.globalAlpha;
        ctx.globalCompositeOperation = 'lighter';
        const lowTier = (this._q.shadowMul || 0) === 0;
        ctx.imageSmoothingEnabled = !lowTier;

        const budget = Math.max(60, this._q.particleFrameBudget | 0);
        const count = this.active.length;
        const stride = count > budget ? Math.ceil(count / budget) : 1;
        for (let i = 0; i < count; i += stride) {
            const p = this.active[i];
            const alpha = Math.max(0, 1 - (p.t / p.life));
            if (window.EDMHitParticleSprites) {
                window.EDMHitParticleSprites.ensureSprites(this._spriteCache, this._spriteBuckets, p.color);
                const buckets = this._spriteCache.get(p.color);
                const { r } = window.EDMHitParticleSprites.nearestBucketRadius(this._spriteBuckets, p.size);
                const entry = buckets.find(b => b.r === r) || buckets[0];
                const img = entry.canvas;
                const drawR = p.size;
                const drawW = drawR * 2;
                const drawH = drawR * 2;
                const dx = p.x - drawR;
                const dy = p.y - drawR;
                ctx.globalAlpha = alpha * 0.95;
                ctx.drawImage(img, dx, dy, drawW, drawH);
            }
        }
        ctx.globalCompositeOperation = prevComp;
        ctx.globalAlpha = prevAlpha;
    }
}
window.EDMHitParticleSystem = EDMHitParticleSystem;