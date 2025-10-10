class EDMLevelSelectScene {
    constructor(stateManager, uiManager, levelManager) {
        this.stateManager = stateManager;
        this.uiManager = uiManager;
        this.levelManager = levelManager;
        this._handlers = [];
        this._scrollContainer = null;
    }
    onEnter() {
        const levels = this.levelManager.getLevels();
        const levelCards = levels.map((lvl, i) => {
            const hue = (i * 36) % 360;
            const lv = (lvl && (lvl.difficultyLevel|| (i+1)))|0;
            // Build inline style for art: prefer coverArt image, fallback to hue-tinted gradient
            const gradient = `linear-gradient(135deg, hsla(${hue}, 90%, 60%, 0.22), hsla(${(hue+60)%360}, 90%, 60%, 0.22))`;
            const artStyle = (lvl && lvl.coverArt)
              ? `background-image: ${gradient}, url('${lvl.coverArt}')`
              : `background: ${gradient}`;
            return `
              <button class="level-btn" data-idx="${i}" aria-label="Select ${lvl.name} at ${lvl.bpm} BPM, Level ${lv} of 10">
                <div class="level-card">
                  <div class="level-art" style="${artStyle};"></div>
                  <div class="level-title">${lvl.name}</div>
                  <div class="level-meta">BPM ${lvl.bpm} · Lv ${lv}/10</div>
                </div>
              </button>`;
        }).join('');

        const html = `
        <div class="menu-wrap">
          <button class="menu-btn menu-back" id="back-top" aria-label="Back to Title">← Back</button>
          <div class="menu-hero" aria-hidden="true"></div>
          <div class="menu-panel" role="dialog" aria-label="Level Select">
            <div class="logo">LEVEL SELECT</div>
            <div class="level-scroll-container">
              <div class="level-grid">${levelCards}</div>
            </div>
            <div class="scroll-hint">Scroll to see more levels</div>
            <div class="menu-group" style="margin-top:24px;">
              <button class="menu-btn" id="back-btn">Back</button>
            </div>
          </div>
        </div>`;
        this.uiManager.show(html);
        setTimeout(() => { this._setupEvents(); }, 10);
    }
    _setupEvents() {
        // Set up scroll container reference
        this._scrollContainer = this.uiManager.overlayDiv.querySelector('.level-scroll-container');
        
        // Add scroll wheel support
        if (this._scrollContainer) {
            const onWheel = (e) => {
                e.preventDefault();
                const scrollAmount = e.deltaY * 0.8; // Smooth scroll multiplier
                this._scrollContainer.scrollTop += scrollAmount;
                
                // Update scroll hint visibility
                this._updateScrollHint();
            };
            
            this._scrollContainer.addEventListener('wheel', onWheel, { passive: false });
            this._handlers.push({ el: this._scrollContainer, type: 'wheel', fn: onWheel });
            
            // Also handle touch scrolling on mobile
            let touchStartY = 0;
            const onTouchStart = (e) => {
                touchStartY = e.touches[0].clientY;
            };
            const onTouchMove = (e) => {
                const touchY = e.touches[0].clientY;
                const deltaY = touchStartY - touchY;
                this._scrollContainer.scrollTop += deltaY * 0.5;
                touchStartY = touchY;
                this._updateScrollHint();
                e.preventDefault();
            };
            
            this._scrollContainer.addEventListener('touchstart', onTouchStart);
            this._scrollContainer.addEventListener('touchmove', onTouchMove, { passive: false });
            this._handlers.push({ el: this._scrollContainer, type: 'touchstart', fn: onTouchStart });
            this._handlers.push({ el: this._scrollContainer, type: 'touchmove', fn: onTouchMove });
            
            // Initial scroll hint update
            setTimeout(() => this._updateScrollHint(), 100);
        }

        const btns = this.uiManager.overlayDiv.querySelectorAll('.level-btn');
        btns.forEach(btn => {
            const onClick = () => {
                const idx = parseInt(btn.getAttribute('data-idx'));
                // tactile feedback
                this._playUI('confirm');
                this._vibe('click');
                this.stateManager.switchState('preload', idx);
            };
            const onDown = () => btn.classList.add('is-pressed');
            const onUp = () => btn.classList.remove('is-pressed');
            btn.addEventListener('pointerdown', onDown);
            btn.addEventListener('pointerup', onUp);
            btn.addEventListener('pointerleave', onUp);
            btn.onclick = onClick;
            this._handlers.push({ el: btn, type: 'click', fn: onClick });
            this._handlers.push({ el: btn, type: 'pointerdown', fn: onDown });
            this._handlers.push({ el: btn, type: 'pointerup', fn: onUp });
            this._handlers.push({ el: btn, type: 'pointerleave', fn: onUp });
        });
        
        const onBack = () => { this._playUI('back'); this.stateManager.switchState('menu'); };
        const hookBack = (el) => {
            if (!el) return;
            const onDown = () => el.classList.add('is-pressed');
            const onUp = () => el.classList.remove('is-pressed');
            el.addEventListener('pointerdown', onDown);
            el.addEventListener('pointerup', onUp);
            el.addEventListener('pointerleave', onUp);
            el.onclick = onBack;
            this._handlers.push({ el, type: 'click', fn: onBack });
            this._handlers.push({ el, type: 'pointerdown', fn: onDown });
            this._handlers.push({ el, type: 'pointerup', fn: onUp });
            this._handlers.push({ el, type: 'pointerleave', fn: onUp });
        };
        hookBack(document.getElementById('back-btn'));
        hookBack(document.getElementById('back-top'));
    }
    
    _updateScrollHint() {
        const hint = this.uiManager.overlayDiv.querySelector('.scroll-hint');
        if (!hint || !this._scrollContainer) return;
        
        const { scrollTop, scrollHeight, clientHeight } = this._scrollContainer;
        const isScrollable = scrollHeight > clientHeight;
        const isAtBottom = scrollTop + clientHeight >= scrollHeight - 10;
        
        if (!isScrollable || isAtBottom) {
            hint.style.opacity = '0';
        } else {
            hint.style.opacity = '0.7';
        }
    }
    
    _playUI(type) {
        if (window.main && window.main.audioManager && typeof window.main.audioManager.playUISound === 'function') {
            try { window.main.audioManager.playUISound(type || 'confirm'); } catch(_) {}
        }
    }
    _vibe(kind) {
        const mode = (window.EDMSettings && window.EDMSettings.hapticsMode && window.EDMSettings.hapticsMode()) || 'off';
        if (mode !== 'all') return; // respect haptics setting; only vibrate for 'all'
        if (navigator.vibrate) {
            try { navigator.vibrate(kind === 'click' ? 12 : 8); } catch(_) {}
        }
    }
    onExit() {
        // remove any handlers added
        this._handlers.forEach(h => { try { h.el.removeEventListener(h.type, h.fn); } catch(e){} });
        this._handlers = [];
        this._scrollContainer = null;
        this.uiManager.hide();
    }
    render() {}
    update() {}
    handleInput() {}
}
window.EDMLevelSelectScene = EDMLevelSelectScene;