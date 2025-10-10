class EDMGameLoop {
    constructor(stateManager, renderer, canvas, qualityManager = null) {
        this.stateManager = stateManager;
        this.renderer = renderer;
        this.canvas = canvas;
        this.qualityManager = qualityManager;

        // Fixed-step update accumulator
        this.step = 1 / 60; // 60Hz logic
        this.accumulator = 0;
        this.lastTime = window.EDMUtils.now();
        this.maxAccum = 0.25; // avoid spiral of death

        this.running = false;
        this._boundLoop = this._loop.bind(this);
        this._lastTier = this.qualityManager ? this.qualityManager.getTier() : null;
    }
    start() {
        if (this.running) return;
        this.running = true;
        this.accumulator = 0;
        this.lastTime = window.EDMUtils.now();
        requestAnimationFrame(this._boundLoop);
    }
    _loop(ts) {
        if (!this.running) return;
        if (this.qualityManager && typeof this.qualityManager.beginFrame === 'function') {
            this.qualityManager.beginFrame(ts);
        }

        const now = window.EDMUtils.now();
        let dt = (now - this.lastTime) / 1000;
        this.lastTime = now;

        // Clamp dt to avoid giant jumps
        if (dt > this.maxAccum) dt = this.maxAccum;
        this.accumulator += dt;

        // Run fixed updates at 60Hz
        while (this.accumulator >= this.step) {
            this.stateManager.update(this.step);
            this.accumulator -= this.step;
        }

        // Push dynamic quality settings into renderer just before render
        if (this.qualityManager && typeof this.qualityManager.getSettings === 'function') {
            let settings = this.qualityManager.getSettings();
            // Optional performance mode: prefer medium-tier visuals on mobile and trim effects under load
            try {
                const perfOn = window.EDMSettings && window.EDMSettings.performanceModeEnabled && window.EDMSettings.performanceModeEnabled();
                const isMobile = window.EDMUtils && window.EDMUtils.isMobile && window.EDMUtils.isMobile();
                if (perfOn) {
                    // Force medium-tier visuals on mobile (does not change DPR scale here)
                    const tier = this.qualityManager.getTier();
                    if (isMobile && tier === 'high' && window.EDMQualityTierSettings && window.EDMQualityTierSettings.settingsByTier) {
                        settings = Object.assign({}, window.EDMQualityTierSettings.settingsByTier.medium);
                    }
                    // If FPS has been low for ~1s, disable hold glow and further reduce particle frame budget a touch
                    if (typeof this.qualityManager.performanceHint === 'function') {
                        const hint = this.qualityManager.performanceHint();
                        if (hint && hint.sustainedBelow52For1s) {
                            settings = Object.assign({}, settings, { holdGlowEnabled: false, particleFrameBudget: Math.max(80, Math.floor((settings && settings.particleFrameBudget) ? settings.particleFrameBudget * 0.9 : 144 * 0.9)) });
                        }
                    }
                }
            } catch(_) {}

            if (this.renderer && typeof this.renderer.setQualitySettings === 'function') {
                this.renderer.setQualitySettings(settings);
            }
        }
        this.stateManager.render(this.renderer.ctx);

        if (this.qualityManager && typeof this.qualityManager.endFrame === 'function') {
            this.qualityManager.endFrame();
        }

        // Detect quality tier changes and notify the active state for reflow
        if (this.qualityManager) {
            const tier = this.qualityManager.getTier();
            if (tier !== this._lastTier) {
                this._lastTier = tier;
                const settings = this.qualityManager.getSettings();
                const stateObj = this.stateManager.states[this.stateManager.currentState];
                if (stateObj && typeof stateObj.onQualityTierChanged === 'function') {
                    stateObj.onQualityTierChanged(settings, tier);
                }
                // Optional global hook: allow main to trigger a canvas DPR resize (debounced)
                if (typeof window !== 'undefined' && window.main && typeof window.main.onQualityTierChanged === 'function') {
                    try { window.main.onQualityTierChanged(settings, tier); } catch(_){}
                }
            } else if (typeof this.qualityManager.consumeScaleChangeFlag === 'function' && this.qualityManager.consumeScaleChangeFlag()) {
                // Within-tier DPR fine-tune: request a debounced resize/reflow using current tier settings
                const settings = this.qualityManager.getSettings();
                if (typeof window !== 'undefined' && window.main && typeof window.main.onQualityTierChanged === 'function') {
                    try { window.main.onQualityTierChanged(settings, tier); } catch(_){}
                }
            }
        }

        requestAnimationFrame(this._boundLoop);
    }
    stop() {
        this.running = false;
    }
}
window.EDMGameLoop = EDMGameLoop;