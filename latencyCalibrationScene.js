class EDMLatencyCalibrationScene {
    constructor(stateManager, uiManager) {
        this.stateManager = stateManager;
        this.uiManager = uiManager;
        this._keyHandler = this._onKeyDown.bind(this);
        this._tapHandler = null;
        this._running = false;
        this._bpm = 120;
        this._beatIntervalMs = 500; // 120 BPM default
        this._nextBeatAt = 0;
        this._beatTimer = null;
        this._audioCtx = null;
        this._clickGain = null;
        this._lastBeats = []; // recent beat times (perf.now)
        this._taps = [];      // recent tap times (perf.now)
    }

    onEnter() {
        const currentOffset = window.EDMSettings.latencyOffsetMs();
        const html = `
        <div class="menu-wrap" role="dialog" aria-label="Latency Calibration">
            <div class="menu-panel" style="max-width:720px">
                <div class="logo">Latency Calibration</div>
                <p>Tap to the click, then fine-tune with the slider. The game will apply this offset to judging.</p>
                <div class="menu-group" style="gap:12px">
                    <button class="menu-btn" id="calib-start-stop">Start Metronome</button>
                    <button class="menu-btn" id="calib-tap">Tap (Space)</button>
                </div>
                <div class="menu-group" style="gap:12px">
                    <label for="calib-bpm">BPM</label>
                    <input id="calib-bpm" type="range" min="60" max="180" step="1" value="120" />
                    <span id="calib-bpm-val">120</span>
                </div>
                <div class="menu-group" style="gap:12px">
                    <label for="calib-offset">Offset (ms)</label>
                    <input id="calib-offset" type="range" min="-200" max="200" step="1" value="${currentOffset}" />
                    <span id="calib-offset-val">${currentOffset} ms</span>
                    <button class="menu-btn" id="calib-save">Save</button>
                </div>
                <div id="calib-readout" class="menu-hint" aria-live="polite">Tap a few times to estimate your offset.</div>
                <div class="menu-group" style="margin-top:12px">
                    <button class="menu-btn" id="calib-back">Back</button>
                </div>
            </div>
        </div>`;
        this.uiManager.show(html);

        setTimeout(() => {
            const btnStart = document.getElementById('calib-start-stop');
            const btnTap = document.getElementById('calib-tap');
            const bpmSlider = document.getElementById('calib-bpm');
            const bpmVal = document.getElementById('calib-bpm-val');
            const offsetSlider = document.getElementById('calib-offset');
            const offsetVal = document.getElementById('calib-offset-val');
            const btnSave = document.getElementById('calib-save');
            const btnBack = document.getElementById('calib-back');
            const readout = document.getElementById('calib-readout');

            if (btnStart) btnStart.onclick = () => this._toggleMetronome(btnStart);
            if (btnTap) {
                this._tapHandler = () => this._registerTap(readout);
                btnTap.onclick = this._tapHandler;
            }
            if (bpmSlider) {
                bpmSlider.oninput = () => {
                    const v = parseInt(bpmSlider.value, 10) || 120;
                    bpmVal.textContent = v;
                    this._setBPM(v);
                };
            }
            if (offsetSlider) {
                offsetSlider.oninput = () => {
                    const v = parseInt(offsetSlider.value, 10) || 0;
                    offsetVal.textContent = `${v} ms`;
                    window.EDMSettings.set({ latencyOffsetMs: v });
                };
            }
            if (btnSave) btnSave.onclick = () => {
                const v = parseInt(offsetSlider.value, 10) || 0;
                window.EDMSettings.set({ latencyOffsetMs: v });
                readout.textContent = `Saved: ${v} ms`;
            };
            if (btnBack) btnBack.onclick = () => this.stateManager.switchState('menu');

            window.addEventListener('keydown', this._keyHandler);
        }, 0);
    }

    onExit() {
        window.removeEventListener('keydown', this._keyHandler);
        this._stopMetronome();
        this.uiManager.hide();
    }

    _onKeyDown(e) {
        if (e.code === 'Space') {
            e.preventDefault();
            const readout = document.getElementById('calib-readout');
            this._registerTap(readout);
        } else if (e.code === 'Escape') {
            e.preventDefault();
            this.stateManager.switchState('menu');
        }
    }

    _setBPM(bpm) {
        this._bpm = Math.max(60, Math.min(180, bpm||120));
        this._beatIntervalMs = 60000 / this._bpm;
        if (this._running) this._restartMetronome();
    }

    _ensureAudio() {
        if (this._audioCtx) return;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this._audioCtx = new Ctx({ latencyHint: 'interactive' });
        this._clickGain = this._audioCtx.createGain();
        this._clickGain.gain.value = 0.0;
        this._clickGain.connect(this._audioCtx.destination);
    }

    _click() {
        this._ensureAudio();
        if (!this._audioCtx) return;
        const t0 = this._audioCtx.currentTime;
        const osc = this._audioCtx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 1000;
        osc.connect(this._clickGain);
        // Short tick envelope
        const g = this._clickGain.gain;
        g.cancelScheduledValues(t0);
        g.setValueAtTime(0.0, t0);
        g.linearRampToValueAtTime(0.45, t0 + 0.002);
        g.exponentialRampToValueAtTime(0.001, t0 + 0.06);
        osc.start(t0);
        osc.stop(t0 + 0.07);
    }

    _toggleMetronome(btn) {
        if (this._running) {
            this._stopMetronome();
            if (btn) btn.textContent = 'Start Metronome';
        } else {
            this._startMetronome();
            if (btn) btn.textContent = 'Stop Metronome';
        }
    }

    _startMetronome() {
        this._running = true;
        this._lastBeats = [];
        this._taps = [];
        this._nextBeatAt = performance.now() + 300; // small lead-in
        this._scheduleNextBeat();
    }

    _restartMetronome() {
        if (!this._running) return;
        clearTimeout(this._beatTimer);
        this._nextBeatAt = performance.now() + 300;
        this._lastBeats = [];
        this._taps = [];
        this._scheduleNextBeat();
    }

    _stopMetronome() {
        this._running = false;
        if (this._beatTimer) clearTimeout(this._beatTimer);
        this._beatTimer = null;
    }

    _scheduleNextBeat() {
        if (!this._running) return;
        const now = performance.now();
        const delay = Math.max(0, this._nextBeatAt - now);
        this._beatTimer = setTimeout(() => {
            this._lastBeats.push(performance.now());
            if (this._lastBeats.length > 32) this._lastBeats.shift();
            this._click();
            this._nextBeatAt += this._beatIntervalMs;
            this._scheduleNextBeat();
        }, delay);
    }

    _registerTap(readoutEl) {
        const t = performance.now();
        this._taps.push(t);
        if (this._taps.length > 16) this._taps.shift();
        const suggestion = this._estimateOffset();
        const offset = window.EDMSettings.latencyOffsetMs();
        if (readoutEl) readoutEl.textContent = isFinite(suggestion)
            ? `Suggested offset: ${Math.round(suggestion)} ms • Current: ${offset} ms`
            : `Tap a few times to estimate your offset.`;
    }

    _estimateOffset() {
        if (!this._lastBeats.length || !this._taps.length) return NaN;
        // For each tap, compare to nearest recent beat, collect signed deltas
        const deltas = [];
        for (let i = 0; i < this._taps.length; i++) {
            const tap = this._taps[i];
            let best = Infinity;
            let bestDelta = 0;
            for (let j = 0; j < this._lastBeats.length; j++) {
                const d = tap - this._lastBeats[j];
                if (Math.abs(d) < best) { best = Math.abs(d); bestDelta = d; }
            }
            if (isFinite(bestDelta)) deltas.push(bestDelta);
        }
        if (!deltas.length) return NaN;
        // Use median for robustness
        deltas.sort((a,b)=>a-b);
        const mid = Math.floor(deltas.length/2);
        const med = deltas.length % 2 ? deltas[mid] : 0.5*(deltas[mid-1]+deltas[mid]);
        return med; // ms
    }

    update() {}
    render() {}
    handleInput() {}
}
window.EDMLatencyCalibrationScene = EDMLatencyCalibrationScene;