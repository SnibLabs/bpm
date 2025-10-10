class EDMAudioManager {
    constructor() {
        this.audioCtx = null;
        this.currentAudioBuffer = null;
        this.currentSource = null;
        // Processing chain
        this.gainNode = null;
        this.compressor = null;
        this.eqFilter = null;

        this.startTime = 0; // AudioContext time when started
        this.pauseOffset = 0;
        this.isPlaying = false;
        this.onEnded = null;
        this.songUrl = '';
        this.songLoaded = false;
        this._unlocked = false;
        this._unlockHandlersBound = false;

        // MediaElement fallback
        this.mediaElement = null;
        this._usingElement = false;

        // Small pool limit for simultaneous stingers
        this._activeStingers = 0;
        this._maxStingers = 4;

        this._setupContext();
    }
    _setupContext() {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) { return; }
        try {
            // Favor stable playback buffering for music; still responsive for UI bips
            this.audioCtx = new Ctx({ latencyHint: 'playback' });
        } catch(_) {
            this.audioCtx = new Ctx();
        }
        // Gain for master volume
        this.gainNode = this.audioCtx.createGain();
        this.gainNode.gain.value = 1.0;
        // Gentle compressor to tame peaks and boost loudness
        this.compressor = this.audioCtx.createDynamicsCompressor();
        try {
            this.compressor.threshold.value = -18;
            this.compressor.knee.value = 18;
            this.compressor.ratio.value = 3;
            this.compressor.attack.value = 0.003;
            this.compressor.release.value = 0.22;
        } catch(_) {}
        // Subtle highshelf EQ to brighten mix for small speakers
        this.eqFilter = this.audioCtx.createBiquadFilter();
        this.eqFilter.type = 'highshelf';
        this.eqFilter.frequency.value = 4200; // Hz
        this.eqFilter.gain.value = 2.5;      // dB
        // Connect processing chain: source -> EQ -> compressor -> gain -> destination
        this.gainNode.connect(this.audioCtx.destination);

        // Attempt early unlock if possible
        this._installUnlockHandlers();
    }

    _installUnlockHandlers() {
        if (!this.audioCtx || this._unlockHandlersBound) return;
        const tryResume = async () => {
            try {
                if (!this.audioCtx) return;
                if (this.audioCtx.state === 'suspended') {
                    await this.audioCtx.resume();
                }
                if (this.audioCtx.state === 'running') {
                    this._unlocked = true;
                    remove();
                }
            } catch(_) {}
        };
        const remove = () => {
            if (!this._unlockHandlersBound) return;
            this._unlockHandlersBound = false;
            window.removeEventListener('pointerdown', tryResume);
            window.removeEventListener('touchstart', tryResume, { passive: true });
            window.removeEventListener('keydown', tryResume);
            window.removeEventListener('mousedown', tryResume);
        };
        this._unlockHandlersBound = true;
        window.addEventListener('pointerdown', tryResume, { once: false });
        window.addEventListener('touchstart', tryResume, { passive: true, once: false });
        window.addEventListener('keydown', tryResume, { once: false });
        window.addEventListener('mousedown', tryResume, { once: false });
    }

    async ensureUnlocked() {
        if (!this.audioCtx) return;
        if (this.audioCtx.state === 'suspended') {
            try { await this.audioCtx.resume(); } catch(_) {}
        }
        if (this.audioCtx.state !== 'running') {
            this._installUnlockHandlers();
        }
    }

    _cleanupElement() {
        if (this.mediaElement) {
            try { this.mediaElement.pause(); } catch(_) {}
            try { this.mediaElement.src = ''; } catch(_) {}
        }
        this.mediaElement = null;
        this._usingElement = false;
    }

    _loadViaElement(url, onLoad) {
        this._cleanupElement();
        const el = new Audio();
        el.crossOrigin = 'anonymous';
        el.preload = 'auto';
        el.src = url;
        const onCanPlay = () => {
            this.currentAudioBuffer = null; // explicit: not using buffer path
            this.songLoaded = true;
            this._usingElement = true;
            this.mediaElement = el;
            if (onLoad) onLoad();
            cleanup();
        };
        const onErr = () => {
            cleanup();
            this.songLoaded = false;
            if (onLoad) onLoad('error');
        };
        const cleanup = () => {
            el.removeEventListener('canplaythrough', onCanPlay);
            el.removeEventListener('loadedmetadata', onCanPlay);
            el.removeEventListener('error', onErr);
        };
        el.addEventListener('canplaythrough', onCanPlay, { once: true });
        el.addEventListener('loadedmetadata', onCanPlay, { once: true });
        el.addEventListener('error', onErr, { once: true });
        // Kick off download
        try { el.load(); } catch(_) {}
    }

    loadSong(url, onLoad) {
        this.stop();
        this.songLoaded = false;
        this.songUrl = url;
        this._cleanupElement();
        // Try WebAudio fetch/decode first
        fetch(url)
        .then(r => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.arrayBuffer();
        })
        .then(buf => this.audioCtx.decodeAudioData(buf))
        .then(decoded => {
            this.currentAudioBuffer = decoded;
            this.songLoaded = true;
            if (onLoad) onLoad();
        })
        .catch(() => {
            // Fallback to streaming via HTMLAudioElement
            this._loadViaElement(url, onLoad);
        });
    }

    isUsingElement() { return !!this._usingElement; }
    getDuration() {
        if (this._usingElement && this.mediaElement) return this.mediaElement.duration || 0;
        if (this.currentAudioBuffer) return this.currentAudioBuffer.duration || 0;
        return 0;
    }

    async play(seekTime = 0) {
        // MediaElement path
        if (this._usingElement && this.mediaElement) {
            const el = this.mediaElement;
            try { el.currentTime = Math.max(0, seekTime || 0); } catch(_) {}
            const tryPlay = async () => {
                try {
                    const p = el.play();
                    if (p && typeof p.then === 'function') await p;
                    this.isPlaying = true;
                } catch(_) {
                    // Wait for user gesture to try again
                    const resumeAndPlay = async () => {
                        try {
                            const pp = el.play();
                            if (pp && typeof pp.then === 'function') await pp;
                            this.isPlaying = true;
                            cleanup();
                        } catch(_) {}
                    };
                    const cleanup = () => {
                        window.removeEventListener('pointerdown', resumeAndPlay);
                        window.removeEventListener('touchstart', resumeAndPlay);
                        window.removeEventListener('keydown', resumeAndPlay);
                        window.removeEventListener('mousedown', resumeAndPlay);
                    };
                    window.addEventListener('pointerdown', resumeAndPlay, { once: true });
                    window.addEventListener('touchstart', resumeAndPlay, { once: true });
                    window.addEventListener('keydown', resumeAndPlay, { once: true });
                    window.addEventListener('mousedown', resumeAndPlay, { once: true });
                }
            };
            if (!el.onended) {
                el.onended = () => {
                    this.isPlaying = false;
                    if (this.onEnded) this.onEnded();
                };
            }
            await tryPlay();
            return;
        }

        // WebAudio buffer path
        if (!this.currentAudioBuffer || !this.audioCtx) return;
        await this.ensureUnlocked();

        const doStart = () => {
            if (this.currentSource) {
                try { this.currentSource.stop(); } catch(_) {}
            }
            this.currentSource = this.audioCtx.createBufferSource();
            this.currentSource.buffer = this.currentAudioBuffer;
            try {
                this.currentSource.connect(this.eqFilter);
                this.eqFilter.connect(this.compressor);
                this.compressor.connect(this.gainNode);
            } catch(_) {
                this.currentSource.connect(this.gainNode);
            }
            this.currentSource.onended = () => {
                this.isPlaying = false;
                if (this.onEnded) this.onEnded();
            };
            this.startTime = this.audioCtx.currentTime - (seekTime || 0);
            try { this.currentSource.start(0, seekTime || 0); } catch(_) {}
            this.isPlaying = true;
        };

        if (this.audioCtx.state !== 'running') {
            const resumeAndStart = async () => {
                try { await this.audioCtx.resume(); } catch(_) {}
                if (this.audioCtx.state === 'running') {
                    doStart();
                    cleanup();
                }
            };
            const cleanup = () => {
                window.removeEventListener('pointerdown', resumeAndStart);
                window.removeEventListener('touchstart', resumeAndStart);
                window.removeEventListener('keydown', resumeAndStart);
                window.removeEventListener('mousedown', resumeAndStart);
            };
            window.addEventListener('pointerdown', resumeAndStart, { once: true });
            window.addEventListener('touchstart', resumeAndStart, { once: true });
            window.addEventListener('keydown', resumeAndStart, { once: true });
            window.addEventListener('mousedown', resumeAndStart, { once: true });
            return;
        }
        doStart();
    }

    pause() {
        if (!this.isPlaying) return;
        if (this._usingElement && this.mediaElement) {
            try { this.mediaElement.pause(); } catch(_) {}
            this.pauseOffset = this.getCurrentTime();
            this.isPlaying = false;
            return;
        }
        this.pauseOffset = this.getCurrentTime();
        this.stop();
    }
    resume() { this.play(this.pauseOffset); }
    stop() {
        if (this._usingElement && this.mediaElement) {
            try { this.mediaElement.pause(); } catch(_) {}
            try { this.mediaElement.currentTime = 0; } catch(_) {}
            this.isPlaying = false;
            return;
        }
        if (this.currentSource) {
            try { this.currentSource.stop(); } catch(e){}
        }
        this.currentSource = null;
        this.isPlaying = false;
    }
    getCurrentTime() {
        if (this._usingElement && this.mediaElement) {
            return this.mediaElement.currentTime || 0;
        }
        if (!this.isPlaying) {
            return this.pauseOffset;
        }
        return this.audioCtx ? (this.audioCtx.currentTime - this.startTime) : 0;
    }
    setMasterVolume(v) {
        const val = Math.max(0, Math.min(1, v));
        if (this._usingElement && this.mediaElement) {
            try { this.mediaElement.volume = val; } catch(_) {}
            return;
        }
        if (!this.gainNode || !this.audioCtx) return;
        this.gainNode.gain.setTargetAtTime(val, this.audioCtx.currentTime, 0.01);
    }

    // Judgment stingers disabled (no-op) per player preference
    playJudgementStinger(label) {
        // Intentionally empty: hit/miss beeps are disabled to avoid distraction.
        // We keep the method to maintain API compatibility with callers.
        return;
    }

    // Subtle UI sounds for menus (move/confirm/back), scaled by FX volume
    playUISound(type) {
        try {
            const vol = (window.EDMSettings && window.EDMSettings.fxVolume && window.EDMSettings.fxVolume()) || 0;
            if (!this.audioCtx || vol <= 0) return;
            const ctx = this.audioCtx;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const base = type === 'confirm' ? 560 : (type === 'back' ? 280 : 420);
            const dur = type === 'confirm' ? 0.05 : 0.04;
            const target = base + (type === 'move' ? 40 : 0);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base, now);
            osc.frequency.exponentialRampToValueAtTime(target, now + dur);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(0.08 * vol, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        } catch(_) {}
    }
}
window.EDMAudioManager = EDMAudioManager;