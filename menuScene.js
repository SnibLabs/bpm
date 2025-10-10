class EDMMenuScene {
    constructor(stateManager, uiManager) {
        this.stateManager = stateManager;
        this.uiManager = uiManager;
        this.buttons = [];
        this.selectedIndex = 0;
        this._keyHandler = this._onKeyDown.bind(this);
        this._hoverHandler = this._onMouseOver.bind(this);

        // Title background image (menu-only)
        this._bgUrl = 'https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/bg_1758265170697.png';
        this._bgImg = null;
        this._bgLoaded = false;
        this._bgTried = false;

        // Left side decorative image (side-by-side layout)
        this._leftImageUrl = 'https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/menu_1758418676713.png';
        this._leftImg = null;
        this._leftImgLoaded = false;
        this._leftImgTried = false;

        // Branding logo (Snib.ai)
        this._brandUrl = 'https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/makko_1760064279146.png';
    }

    onEnter() {
        // Build a side-by-side row: left art, right vertical menu tile with brand inside
        const html = `
            <div class="menu-wrap" role="menu" aria-label="Main menu">
                <div class="title-row">
                    <div class="title-art" aria-hidden="true">
                        <img class="title-art-img" src="${this._leftImageUrl}" alt="Decorative game art" loading="eager" decoding="async" />
                    </div>

                    <div class="menu-panel" aria-live="polite">
                        <div class="logo" aria-label="Neon Flow">NEON FLOW</div>
                        <div class="menu-subtitle" aria-hidden="true">Ride the beat.</div>

                        <div class="menu-group" role="group" aria-label="Primary actions">
                            <button class="menu-btn" id="start-btn" data-index="0" tabindex="0" aria-label="Start Game">Start Game</button>
                            <button class="menu-btn" id="levelselect-btn" data-index="1" tabindex="0" aria-label="Level Select">Level Select</button>
                            <button class="menu-btn" id="tutorial-btn" data-index="2" tabindex="0" aria-label="How to Play">How to Play</button>
                            <button class="menu-btn" id="latency-btn" data-index="3" tabindex="0" aria-label="Latency Calibration">Latency Calibration</button>
                            <button class="menu-btn" id="options-btn" data-index="4" tabindex="0" aria-label="Accessibility and Options">Options</button>
                        </div>

                        <div class="menu-bottom">
                            <div class="menu-hint" aria-hidden="true">▲/▼ to navigate • Enter to select</div>
                            <div class="brand-badge" aria-hidden="true">
                                <img class="brand-img" src="${this._brandUrl}" alt="Made with Snib.ai" loading="eager" decoding="async" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>`;
        this.uiManager.show(html);

        // Start loading the menu background image (once)
        if (!this._bgTried) {
            this._bgTried = true;
            this._bgImg = new Image();
            this._bgImg.onload = () => { this._bgLoaded = true; };
            this._bgImg.onerror = () => { this._bgLoaded = false; };
            this._bgImg.decoding = 'async';
            this._bgImg.loading = 'eager';
            this._bgImg.src = this._bgUrl;
        }

        // Preload the left art (once)
        if (!this._leftImgTried) {
            this._leftImgTried = true;
            this._leftImg = new Image();
            this._leftImg.onload = () => { this._leftImgLoaded = true; };
            this._leftImg.onerror = () => { this._leftImgLoaded = false; };
            this._leftImg.decoding = 'async';
            this._leftImg.loading = 'eager';
            this._leftImg.src = this._leftImageUrl;
        }

        // Delay to ensure DOM is in place
        setTimeout(() => {
            this._cacheButtons();
            this._setupEvents();
            this._focusButton(0);
        }, 0);
    }

    _cacheButtons() {
        this.buttons = [
            document.getElementById('start-btn'),
            document.getElementById('levelselect-btn'),
            document.getElementById('tutorial-btn'),
            document.getElementById('latency-btn'),
            document.getElementById('options-btn')
        ].filter(Boolean);
    }

    _setupEvents() {
        const startBtn = document.getElementById('start-btn');
        const levelBtn = document.getElementById('levelselect-btn');
        const tutorialBtn = document.getElementById('tutorial-btn');
        const latencyBtn = document.getElementById('latency-btn');
        const optionsBtn = document.getElementById('options-btn');

        if (startBtn) startBtn.onclick = () => this.stateManager.switchState('game', 0);
        if (levelBtn) levelBtn.onclick = () => this.stateManager.switchState('levelselect');
        if (tutorialBtn) tutorialBtn.onclick = () => this.stateManager.switchState('tutorial');
        if (latencyBtn) latencyBtn.onclick = () => this.stateManager.switchState('calibration');
        if (optionsBtn) optionsBtn.onclick = () => this.stateManager.switchState('options');

        // Hover moves focus for better UX
        for (const btn of this.buttons) {
            btn.addEventListener('mouseover', this._hoverHandler);
        }

        // Keyboard navigation via scene input
        window.addEventListener('keydown', this._keyHandler);
    }

    _onMouseOver(e) {
        const idx = parseInt(e.currentTarget.getAttribute('data-index'), 10);
        if (!Number.isNaN(idx)) this._focusButton(idx);
    }

    _onKeyDown(e) {
        const code = e.code;
        if (code === 'ArrowDown') {
            e.preventDefault();
            this._move(1);
        } else if (code === 'ArrowUp') {
            e.preventDefault();
            this._move(-1);
        } else if (code === 'Enter' || code === 'Space') {
            e.preventDefault();
            const btn = this.buttons[this.selectedIndex];
            if (btn) btn.click();
        }
    }

    _move(delta) {
        if (!this.buttons.length) return;
        const max = this.buttons.length - 1;
        let next = this.selectedIndex + delta;
        if (next < 0) next = max; else if (next > max) next = 0;
        this._focusButton(next);
    }

    _focusButton(index) {
        if (!this.buttons.length) return;
        this.selectedIndex = index;
        this.buttons.forEach((btn, i) => {
            if (i === index) {
                btn.focus({ preventScroll: true });
                btn.setAttribute('aria-current', 'true');
            } else {
                btn.removeAttribute('aria-current');
            }
        });
    }

    onExit() {
        // Cleanup
        for (const btn of this.buttons) {
            btn.removeEventListener('mouseover', this._hoverHandler);
        }
        window.removeEventListener('keydown', this._keyHandler);
        this.buttons = [];
        this.uiManager.hide();
    }

    // Draw the static background image for the title screen
    render(ctx) {
        const c = ctx && ctx.canvas ? ctx.canvas : null;
        if (!c) return;
        // Fill a dark base first (prevents leftover frames on devices where we skip clearRect globally)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#0b0b16';
        ctx.fillRect(0, 0, c.width, c.height);

        if (this._bgLoaded && this._bgImg && this._bgImg.naturalWidth > 0) {
            // Cover fit while preserving aspect ratio
            const iw = this._bgImg.naturalWidth;
            const ih = this._bgImg.naturalHeight;
            const cw = c.width;
            const ch = c.height;
            const scale = Math.max(cw / iw, ch / ih);
            const dw = Math.ceil(iw * scale);
            const dh = Math.ceil(ih * scale);
            const dx = Math.floor((cw - dw) / 2);
            const dy = Math.floor((ch - dh) / 2);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(this._bgImg, dx, dy, dw, dh);

            // Optional subtle vignette to keep menu text legible on bright backgrounds
            const g = ctx.createRadialGradient(cw/2, ch/2, Math.min(cw, ch)*0.1, cw/2, ch/2, Math.max(cw, ch)*0.65);
            g.addColorStop(0, 'rgba(0,0,0,0)');
            g.addColorStop(1, 'rgba(0,0,0,0.35)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, cw, ch);
        } else {
            // Fallback gradient while image loads or if it fails
            const g = ctx.createLinearGradient(0, 0, 0, c.height);
            g.addColorStop(0, '#1a1033');
            g.addColorStop(1, '#0b0b16');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, c.width, c.height);
        }
        ctx.restore();
    }

    update() {}

    // Let stateManager forward raw events for potential future use
    handleInput(event) {
        // No-op; we use window keydown handler for now to capture Enter as well.
    }
}
window.EDMMenuScene = EDMMenuScene;