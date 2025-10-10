class EDMGameScene {
    constructor(stateManager, uiManager, audioManager, levelManager, renderer, inputHandler, scoreManager, hud) {
        this.stateManager = stateManager;
        this.uiManager = uiManager;
        this.audioManager = audioManager;
        this.levelManager = levelManager;
        this.renderer = renderer;
        this.inputHandler = inputHandler;
        this.scoreManager = scoreManager;
        this.hud = hud;
        this.activeKeyMap = { up: false, down: false, left: false, right: false };
        this.levelIdx = 0;
        this.levelData = null;
        this.spawner = null;
        this.gameStarted = false;
        this.lastInputFeedback = '';
        this.lastInputFeedbackTime = 0;
        this.levelDone = false;
        this.songLoaded = false;
        this.autoMissTimer = 0;
        this._pendingChart = false;
        this.particles = new window.EDMHitParticleSystem(this.renderer.canvas);
        this._q = (window.main && window.main.qualityManager) ? window.main.qualityManager.getSettings() : null;
        this.lastTimingHint = '';
        this.lastTimingHintDir = '';
        this.lastTimingHintAt = 0;
        this._prevFever = false;
        this._prevFlowTier = 1;
        // Duplicate subscription guard
        this._subscribed = false;
        // Duplicate input detection
        this._recvSeq = 0;
        this._lastRecvByDir = { up: 0, down: 0, left: 0, right: 0 };

        // Track recent input events for miss-cause classification
        this._recentInputs = [];
        this._maxRecentInputs = 50;
        this._recentWindowSec = (window.EDMUtils.getTimingWindows().ok || 140) / 1000;
        // Track recent successful hits for NEAR_HIT_AUTOMISS correlation
        this._recentHits = [];
        this._nearHitWindowSec = Math.max(0.03, (window.EDMSettings && window.EDMSettings.nearHitAutoMissMs ? window.EDMSettings.nearHitAutoMissMs() : 180) / 1000);
        // Wrong-lane guidance state
        this._wrongLaneGuidance = null; // { dir, atMs }
        // Quick options overlay element ref
        this._quickOptionsEl = null;
        // Grace systems
        this._firstInputAtSec = null;
        this._pendingMissQueue = [];
        // Duplicate miss prevention - track by note ID and source
        this._lastMissedNote = null;
        this._missedNoteIds = new Set();

        window.debugGame = {
            getJudgmentInfo: () => this.spawner ? this.spawner.getDebugInfo && this.spawner.getDebugInfo() : null,
            getCurrentTime: () => this.audioManager ? this.audioManager.getCurrentTime() : 0,
            getLatency: () => (window.EDMSettings.latencyOffsetMs() || 0) / 1000,
            getTimingWindows: () => window.EDMUtils.getTimingWindows(),
            logMissAnalysis: () => {
                const info = this.spawner && this.spawner.getDebugInfo ? this.spawner.getDebugInfo() : null;
                if (!info) return console.log('No debug info available');
                const misses = info.judgments.filter(j => j.result && j.result.miss);
                const autoMisses = info.judgments.filter(j => j.type === 'AUTO_MISS');
                const inputMisses = info.judgments.filter(j => j.type === 'INPUT' && j.result && j.result.miss);
                console.log('=== MISS ANALYSIS ===');
                console.log('Total misses:', misses.length);
                console.log('Auto misses:', autoMisses.length);
                console.log('Input misses:', inputMisses.length);
                console.log('Recent judgments:', info.judgments.slice(-10));
                console.log('Active notes:', info.activeNotes);
                console.log('Current song time:', this.audioManager.getCurrentTime().toFixed(3));
                console.log('Latency offset:', ((window.EDMSettings.latencyOffsetMs() || 0) / 1000).toFixed(3));
                console.log('Fall time:', info.fallTime?.toFixed(3));
            },
            analyzeVisualTiming: (dir) => {
                if (!this.spawner) return console.log('No spawner available');
                const currentTime = this.audioManager.getCurrentTime();
                const slice = this.spawner.getActiveSlice();
                const fallTime = this.spawner.getFallTime();
                console.log('=== VISUAL TIMING ANALYSIS ===');
                console.log('Current audio time:', currentTime.toFixed(3));
                console.log('Fall time:', fallTime.toFixed(3));
                console.log('Judgment line Y:', this.spawner.yEnd);
                const laneNotes = slice.notes.filter(n => n.dir === dir && !n.judged).slice(0, 5);
                console.log(`Notes in ${dir} lane:`);
                laneNotes.forEach(n => {
                    const visualY = n.getY(currentTime, fallTime);
                    const distanceToLine = this.spawner.yEnd - visualY;
                    const timeToHit = (n.time_sec - currentTime);
                    console.log(`  - Note at ${n.time_sec.toFixed(3)}s: Y=${visualY.toFixed(1)}, dist=${distanceToLine.toFixed(1)}px, timeToHit=${(timeToHit*1000).toFixed(0)}ms`);
                });
            },
            suggestLatencyOffset: () => {
                const info = this.spawner && this.spawner.getDebugInfo ? this.spawner.getDebugInfo() : null;
                if (!info) return console.log('No debug info available');
                const hits = info.judgments.filter(j => j.type === 'INPUT' && j.result && !j.result.miss);
                if (!hits.length) return console.log('Not enough hits to suggest latency.');
                const deltas = hits.map(h => (h.result.delta * 1000)).sort((a,b)=>a-b);
                const mid = Math.floor(deltas.length/2);
                const median = deltas.length%2 ? deltas[mid] : (deltas[mid-1]+deltas[mid])/2;
                const recommend = -Math.max(-200, Math.min(200, Math.round(median)));
                console.log(`Latency suggestion: median delta=${Math.round(median)}ms → set latencyOffsetMs to ${recommend} (Settings clamped to ±200ms)`);
            },
            toggleInputDedup: () => {
                const curr = window.EDMSettings.inputDedupEnabled();
                window.EDMSettings.set({ inputDedupEnabled: !curr });
                console.log('[OPTIONS] inputDedupEnabled =', !curr);
            },
            setNearHitWindowMs: (ms) => {
                const n = Math.max(30, Math.min(400, +ms||0));
                window.EDMSettings.set({ nearHitAutoMissMs: n });
                this._nearHitWindowSec = n/1000;
                console.log('[OPTIONS] nearHitAutoMissMs =', n);
            },
            openQuickOptions: () => this._openQuickOptions()
        };
    }

    async onEnter(levelIdx=0, preloadInfo=null) {
        this.levelIdx = levelIdx;
        this.levelData = this.levelManager.getLevel(levelIdx);
        this.scoreManager.reset();
        this.activeKeyMap = { up: false, down: false, left: false, right: false };
        this.lastInputFeedback = '';
        this.lastInputFeedbackTime = 0;
        this.lastTimingHint = '';
        this.lastTimingHintDir = '';
        this.lastTimingHintAt = 0;
        this.levelDone = false;
        this.gameStarted = false;
        this.songLoaded = false;
        this.uiManager.hide();
        this._pendingChart = false;
        if (this.particles && typeof this.particles.clear === 'function') this.particles.clear();
        this._prevFever = false;
        this._prevFlowTier = 1;
        this._recentInputs.length = 0;
        this._recentHits.length = 0;
        this._wrongLaneGuidance = null;
        this._nearHitWindowSec = Math.max(0.03, (window.EDMSettings && window.EDMSettings.nearHitAutoMissMs ? window.EDMSettings.nearHitAutoMissMs() : 180) / 1000);
        this._disposeQuickOptions();
        this._firstInputAtSec = null;
        this._pendingMissQueue.length = 0;
        this._lastMissedNote = null;
        this._missedNoteIds.clear();

        if (window.main && window.main.qualityManager && typeof window.main.qualityManager.lockForGameplay === 'function') {
            window.main.qualityManager.lockForGameplay();
        }
        try { if (this.audioManager && typeof this.audioManager.ensureUnlocked === 'function') this.audioManager.ensureUnlocked(); } catch(_) {}
        const q = (window.main && window.main.qualityManager) ? window.main.qualityManager.getSettings() : null;
        if (q) {
            this._q = q;
            if (this.hud && typeof this.hud.setQualitySettings === 'function') this.hud.setQualitySettings(q);
            if (this.particles && typeof this.particles.setQualitySettings === 'function') this.particles.setQualitySettings(q);
        }
        const bpmInit = this.levelData && this.levelData.bpm ? this.levelData.bpm : 120;
        this.renderer.setBGAnimationBPM(bpmInit);

        const preloaded = preloadInfo && preloadInfo.preloaded === true;
        if (preloaded) {
            if (this.levelData && Array.isArray(this.levelData.chart) && this.levelData.chart.length > 0) {
                this.spawner = new window.EDMNoteSpawner(
                    this.levelData,
                    window.main.noteLaneX,
                    window.main.yStart,
                    window.main.yEnd
                );
                this.songLoaded = true;
                this.uiManager.hide();
                this._ensureFallbackChartIfEmpty();
                this._startGame();
                if (!this._subscribed) { this.inputHandler.subscribe(this); this._subscribed = true; }
                return;
            }
        }

        this.uiManager.show(`<div class=\"logo\">Loading...</div>`);
        this.audioManager.loadSong(this.levelData.songUrl, async (err) => {
            if (err) {
                if (!(this.audioManager && this.audioManager.isUsingElement && this.audioManager.isUsingElement())) {
                    this.songLoaded = false;
                    this.uiManager.show(`<div class=\"logo\">Error</div><p>Could not load song.<br>Try again later.</p><button class=\"menu-btn\" id=\"song-fail-back\">Back</button>`);
                    setTimeout(() => {
                        const btn = document.getElementById('song-fail-back');
                        if (btn) btn.onclick = () => this.stateManager.switchState('menu');
                    }, 20);
                    return;
                }
            }
            if ((this.levelIdx === 0) || (this.levelIdx === 1) || (this.levelIdx === 2) || (this.levelIdx === 3) || !this.levelData.chart || this.levelData.chart.length === 0) {
                this._pendingChart = true;
                this.uiManager.show(`<div class=\"logo\">Analyzing Song...</div>`);
                let usedFallbackSynthesis = false;
                if (!this.audioManager.currentAudioBuffer) {
                    let tries = 0;
                    while (!this.audioManager.currentAudioBuffer && tries < 20) { await new Promise(res => setTimeout(res, 50)); tries++; }
                    if (!this.audioManager.currentAudioBuffer && this.audioManager.isUsingElement && this.audioManager.isUsingElement()) {
                        let mtries = 0; let dur = this.audioManager.getDuration();
                        while ((!dur || !isFinite(dur) || dur <= 0) && mtries < 60) { await new Promise(res => setTimeout(res, 50)); dur = this.audioManager.getDuration(); mtries++; }
                        const bpmUsed = (this.levelData && this.levelData.bpm) ? this.levelData.bpm : 120;
                        const period = 60 / bpmUsed; const beatTimes = [];
                        for (let t = 0; t < (dur || 180); t += period) { beatTimes.push(t); }
                        const chart = this.levelManager._generateChartFromBeats(beatTimes, this.levelIdx);
                        this.levelData.chart = chart; usedFallbackSynthesis = true;
                    }
                }
                if (!usedFallbackSynthesis) {
                    if (!this.audioManager.currentAudioBuffer) {
                        const bpmUsed = (this.levelData && this.levelData.bpm) ? this.levelData.bpm : 120;
                        const period = 60 / bpmUsed; const dur = Math.max(60, this.audioManager.getDuration() || 120);
                        const beatTimes = []; for (let t = 0; t < dur; t += period) { beatTimes.push(t); }
                        const chart = this.levelManager._generateChartFromBeats(beatTimes, this.levelIdx);
                        this.levelData.chart = chart;
                    } else {
                        const chart = await this.levelManager.generateChartForLevel(levelIdx, this.audioManager.currentAudioBuffer);
                        this.levelData.chart = chart; if (this.levelData && this.levelData.bpm) { this.renderer.setBGAnimationBPM(this.levelData.bpm); }
                    }
                }
                this._pendingChart = false;
            }

            this.spawner = new window.EDMNoteSpawner(
                this.levelData,
                window.main.noteLaneX,
                window.main.yStart,
                window.main.yEnd
            );
            this.songLoaded = true; this.uiManager.hide();
            this._ensureFallbackChartIfEmpty();
            this._startGame();
        });
        if (!this._subscribed) { this.inputHandler.subscribe(this); this._subscribed = true; }
    }

    _ensureFallbackChartIfEmpty() {
        try {
            if (!this.levelData || !Array.isArray(this.levelData.chart) || this.levelData.chart.length > 0) return;
            const dirs = ['left','down','up','right'];
            const bpm = (this.levelData && this.levelData.bpm) ? this.levelData.bpm : 120;
            const period = 60 / Math.max(60, Math.min(200, bpm));
            const dur = Math.max(12, Math.min(24, this.audioManager.getDuration() || 15));
            const chart = []; let j = 0;
            for (let t = 1.0; t <= dur; t += period) { const dir = dirs[j % 4]; chart.push({ time: t, dir }); j++; }
            this.levelData.chart = chart;
            this.spawner = new window.EDMNoteSpawner(
                this.levelData,
                window.main.noteLaneX,
                window.main.yStart,
                window.main.yEnd
            );
        } catch(_) {}
    }

    _startGame() {
        this.audioManager.play();
        this.audioManager.onEnded = () => { this.levelDone = true; setTimeout(() => this._showGameOver(), 1200); };
        this.gameStarted = true; this.levelDone = false;
        this._prevFever = false; this._prevFlowTier = this.scoreManager.getFlowTier();
        console.log('[DEBUG] Game started - Timing info:');
        console.log('- Audio time:', this.audioManager.getCurrentTime().toFixed(3));
        console.log('- Latency offset:', ((window.EDMSettings.latencyOffsetMs() || 0) / 1000).toFixed(3));
        console.log('- Timing windows:', window.EDMUtils.getTimingWindows());
        console.log('- Fall time:', this.spawner ? this.spawner.getFallTime().toFixed(3) : 'N/A');
        console.log('- Use debugGame.logMissAnalysis() to analyze misses');
        console.log('- Use debugGame.analyzeVisualTiming("left") to check visual sync');
    }

    onExit() {
        this.audioManager.stop();
        if (this._subscribed) { this.inputHandler.unsubscribe(this); this._subscribed = false; }
        this.uiManager.hide();
        this.renderer.setBGAnimationBPM(null);
        if (this.particles && typeof this.particles.clear === 'function') this.particles.clear();
        if (window.main && window.main.qualityManager && typeof window.main.qualityManager.unlockFromGameplay === 'function') {
            window.main.qualityManager.unlockFromGameplay();
        }
        if (this._quickOptionsEl && this._quickOptionsEl.parentNode) this._quickOptionsEl.parentNode.removeChild(this._quickOptionsEl);
        this._quickOptionsEl = null;
        if (window.debugGame) delete window.debugGame;
    }

    _doHaptics(label) {
        const mode = (window.EDMSettings && typeof window.EDMSettings.hapticsMode === 'function') ? window.EDMSettings.hapticsMode() : 'off';
        if (!('vibrate' in navigator)) return; if (mode === 'off') return;
        const up = String(label||'').toUpperCase(); if (mode === 'miss' && up !== 'MISS') return;
        let ms = 0; if (up === 'MISS') ms = 35; else if (up === 'PERFECT') ms = 14; else if (up === 'GREAT') ms = 10; else if (up === 'GOOD' || up === 'OK') ms = 6;
        if (ms > 0) { try { navigator.vibrate(ms); } catch(_) {} }
    }

    _openQuickOptions() {
        this._disposeQuickOptions();
        const el = document.createElement('div');
        el.id = 'nf-quick-options';
        el.style.cssText = 'position:fixed;right:16px;top:16px;z-index:99999;background:rgba(0,0,0,0.75);color:#fff;padding:12px 14px;border-radius:8px;font:14px/1.4 Arial,sans-serif;backdrop-filter: blur(4px);box-shadow:0 6px 20px rgba(0,0,0,.4)';
        el.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <strong>Quick Options</strong>
            <button id="nf-qo-close" style="background:#333;color:#fff;border:0;border-radius:6px;padding:4px 8px;cursor:pointer">×</button>
          </div>
          <label style="display:flex;align-items:center;gap:8px;margin:6px 0">
            <input id="nf-dedup" type="checkbox" ${window.EDMSettings.inputDedupEnabled() ? 'checked' : ''} />
            <span>Input Dedup (per lane)</span>
          </label>
          <div style="display:flex;align-items:center;gap:8px;margin:6px 0">
            <span>Dedup Window</span>
            <input id="nf-dedup-ms" type="number" min="0" max="200" step="5" value="${window.EDMSettings.inputDedupMs()}" style="width:70px"/>
            <span>ms</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin:6px 0">
            <span>Near-Hit Auto-Miss</span>
            <input id="nf-nearhit" type="number" min="30" max="400" step="10" value="${window.EDMSettings.nearHitAutoMissMs()}" style="width:70px"/>
            <span>ms</span>
          </div>
          <label style="display:flex;align-items:center;gap:8px;margin:6px 0">
            <input id="nf-visualmiss" type="checkbox" ${window.EDMSettings.debugVisualOnlyMissEnabled() ? 'checked' : ''} />
            <span>Visual-only MISS (debug)</span>
          </label>
          <div style="display:flex;align-items:center;gap:8px;margin:6px 0">
            <span>Start Grace</span>
            <input id="nf-grace-beats" type="number" min="0" max="8" step="1" value="${window.EDMSettings.startGraceBeats()}" style="width:60px"/>
            <span>beats</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin:6px 0">
            <span>Hold Fail Grace</span>
            <input id="nf-hold-grace" type="number" min="0" max="200" step="10" value="${window.EDMSettings.holdFailGraceMs()}" style="width:70px"/>
            <span>ms</span>
          </div>
        `;
        document.body.appendChild(el);
        this._quickOptionsEl = el;
        const closeBtn = el.querySelector('#nf-qo-close');
        const dedupCb = el.querySelector('#nf-dedup');
        const dedupMs = el.querySelector('#nf-dedup-ms');
        const nearHit = el.querySelector('#nf-nearhit');
        const visualMiss = el.querySelector('#nf-visualmiss');
        const graceBeats = el.querySelector('#nf-grace-beats');
        const holdGrace = el.querySelector('#nf-hold-grace');
        closeBtn.onclick = () => this._disposeQuickOptions();
        dedupCb.onchange = () => { window.EDMSettings.set({ inputDedupEnabled: !!dedupCb.checked }); console.log('[OPTIONS] inputDedupEnabled =', !!dedupCb.checked); };
        dedupMs.onchange = () => { const v = Math.max(0, Math.min(200, +dedupMs.value||0)); window.EDMSettings.set({ inputDedupMs: v }); dedupMs.value = v; console.log('[OPTIONS] inputDedupMs =', v); };
        nearHit.onchange = () => { const v = Math.max(30, Math.min(400, +nearHit.value||0)); window.EDMSettings.set({ nearHitAutoMissMs: v }); nearHit.value = v; this._nearHitWindowSec = v/1000; console.log('[OPTIONS] nearHitAutoMissMs =', v); };
        visualMiss.onchange = () => { window.EDMSettings.set({ debugVisualOnlyMiss: !!visualMiss.checked }); console.log('[OPTIONS] debugVisualOnlyMiss =', !!visualMiss.checked); };
        graceBeats.onchange = () => { const v = Math.max(0, Math.min(8, +graceBeats.value||0)); window.EDMSettings.set({ startGraceBeats: v }); graceBeats.value = v; console.log('[OPTIONS] startGraceBeats =', v); };
        holdGrace.onchange = () => { const v = Math.max(0, Math.min(200, +holdGrace.value||0)); window.EDMSettings.set({ holdFailGraceMs: v }); holdGrace.value = v; console.log('[OPTIONS] holdFailGraceMs =', v); };
    }
    _disposeQuickOptions() { if (this._quickOptionsEl && this._quickOptionsEl.parentNode) { this._quickOptionsEl.parentNode.removeChild(this._quickOptionsEl); } this._quickOptionsEl = null; }

    _handleMiss(source, dir, options) {
        const t = this.audioManager.getCurrentTime();
        const debugVisualOnly = window.EDMSettings && typeof window.EDMSettings.debugVisualOnlyMissEnabled === 'function' ? window.EDMSettings.debugVisualOnlyMissEnabled() : false;
        const forceVisualOnly = options && options.visualOnly === true;
        const visualOnly = !!(debugVisualOnly || forceVisualOnly);
        const noFail = options && options.noFail;
        const reason = (options && options.reason) || null;
        
        // Fix: Prevent duplicate miss handling for same note
        if (options?.note) {
            // Check by note ID to prevent duplicates across all sources
            const noteId = options.note.time_sec + '_' + options.note.dir;
            if (this._missedNoteIds.has(noteId)) {
                console.warn(`[DUPLICATE_MISS] suppressed source=${source} dir=${dir} noteId=${noteId}`);
                return;
            }
            this._missedNoteIds.add(noteId);
            this._lastMissedNote = noteId;
        }
        
        console.warn(`[JUDGE_VISUAL] MISS center flash source=${source} t=${t.toFixed(3)} dir=${dir} visualOnly=${visualOnly}${reason?` reason=${reason}`:''}`);
        if (this.renderer && typeof this.renderer.triggerCenterFlash === 'function') this.renderer.triggerCenterFlash('MISS', dir);
        if (this.renderer && typeof this.renderer.triggerMissShake === 'function' && !noFail) this.renderer.triggerMissShake();
        this._doHaptics('MISS');
        if (!visualOnly) {
            if (!noFail) {
                if (this.scoreManager && typeof this.scoreManager.addHit === 'function') this.scoreManager.addHit('MISS');
            }
            if (this.scoreManager && typeof this.scoreManager.applyFlowFor === 'function') this.scoreManager.applyFlowFor('MISS', { noFail: !!noFail });
            console.warn(`[JUDGE_SCORE] MISS applied source=${source} noFail=${!!noFail}`);
        } else {
            console.warn(`[JUDGE_SCORE] MISS suppressed (visualOnly=true) source=${source}${reason?` reason=${reason}`:''}`);
        }
        this.lastInputFeedback = 'MISS';
        this.lastInputFeedbackTime = window.EDMUtils.now();
        this.lastTimingHint = ''; this.lastTimingHintDir = ''; this.lastTimingHintAt = 0;
    }

    onArrowInput(dir, meta) {
        if (!this.gameStarted || this.levelDone) return;
        const recvId = ++this._recvSeq;
        const audioTime = this.audioManager.getCurrentTime();
        if (this._firstInputAtSec == null) this._firstInputAtSec = audioTime;
        const tPrev = this._lastRecvByDir[dir] || 0;
        const dtPrev = audioTime - tPrev;
        this._lastRecvByDir[dir] = audioTime;

        // Optional receive-side dedup safety net
        try {
            const enabled = window.EDMSettings && typeof window.EDMSettings.inputDedupEnabled === 'function' ? window.EDMSettings.inputDedupEnabled() : false;
            const ms = window.EDMSettings && typeof window.EDMSettings.inputDedupMs === 'function' ? window.EDMSettings.inputDedupMs() : 25;
            const sec = Math.max(0, (ms||0)) / 1000;
            if (enabled && dtPrev >= 0 && dtPrev < sec) {
                console.warn(`[INPUT_DEDUP_RECV] Suppressed seq=${recvId} dir=${dir} dt=${(dtPrev*1000).toFixed(1)}ms (< ${ms}ms) metaId=${meta&&meta.id}`);
                return;
            }
        } catch(_) {}

        if (dtPrev >= 0 && dtPrev < 0.03) {
            console.warn(`[DUPLICATE_INPUT_RECV] seq=${recvId} dir=${dir} dtSinceLast=${(dtPrev*1000).toFixed(1)}ms metaId=${meta&&meta.id}`);
        }

        this.activeKeyMap[dir] = true;
        this.lastTimingHint = ''; this.lastTimingHintDir = ''; this.lastTimingHintAt = 0;

        const noFail = (window.EDMSettings && typeof window.EDMSettings.noFailEnabled === 'function') ? window.EDMSettings.noFailEnabled() : false;
        const showTiming = (window.EDMSettings && typeof window.EDMSettings.showEarlyLateEnabled === 'function') ? window.EDMSettings.showEarlyLateEnabled() : true;
        const latencySec = (window.EDMSettings.latencyOffsetMs() || 0) / 1000;
        const judgmentTime = audioTime + latencySec;

        // Track this input for later miss-cause analysis
        this._recentInputs.push({ dir, t: judgmentTime });
        if (this._recentInputs.length > this._maxRecentInputs) this._recentInputs.shift();
        const oldest = judgmentTime - (this._recentWindowSec * 2);
        while (this._recentInputs.length && this._recentInputs[0].t < oldest) this._recentInputs.shift();

        // Visual snapshot
        if (this.spawner) {
            const slice = this.spawner.getActiveSlice();
            const fallTime = this.spawner.getFallTime();
            const nearestNote = slice.notes.find(n => n.dir === dir && !n.judged);
            if (nearestNote) {
                const visualY = nearestNote.getY(audioTime, fallTime);
                const distanceToLine = this.spawner.yEnd - visualY;
                const timeToHit = nearestNote.time_sec - audioTime;
                console.log(`[VISUAL_DEBUG] ${dir} input: nearest note at Y=${visualY.toFixed(1)} (${distanceToLine.toFixed(1)}px from line), timeToHit=${(timeToHit*1000).toFixed(0)}ms`);
            }
        }
        console.log('[INPUT]', dir, 'at audio:', audioTime.toFixed(3), 'judgment:', judgmentTime.toFixed(3), 'latency:', latencySec.toFixed(3));

        const res = this.spawner.judgeInput(dir, judgmentTime);
        if (res && !res.miss) {
            // Record recent hit for NEAR_HIT_AUTOMISS correlation
            this._recentHits.push({ dir, t: judgmentTime });
            const hitOldest = judgmentTime - 0.5; while (this._recentHits.length && this._recentHits[0].t < hitOldest) this._recentHits.shift();

            const deltaMs = res.delta * 1000;
            const label = window.EDMUtils.accuracyLabel(deltaMs);
            if (this.scoreManager && typeof this.scoreManager.applyFlowFor === 'function') { this.scoreManager.applyFlowFor(label, { noFail }); }
            this.scoreManager.addHit(label);
            this.lastInputFeedback = label; this.lastInputFeedbackTime = window.EDMUtils.now();
            if (showTiming && label !== 'MISS') {
                this.lastTimingHint = deltaMs > 0 ? 'EARLY' : 'LATE';
                this.lastTimingHintDir = dir; this.lastTimingHintAt = window.EDMUtils.now();
            }
            if (this.renderer && typeof this.renderer.triggerCenterFlash === 'function') this.renderer.triggerCenterFlash(label, dir);
            if ((label === 'GREAT' || label === 'PERFECT') && this.renderer && typeof this.renderer.triggerLaneFlash === 'function') { this.renderer.triggerLaneFlash(dir, label); }
            this._doHaptics(label);
            const x = this.spawner.noteLaneX[dir]; const y = this.spawner.yEnd;
            if (this.particles) this.particles.spawnBurst(x, y, dir, label);
        } else if (res && res.miss) {
            console.log('[MISS]', dir, 'result:', res);
            this._handleMiss('inputMiss', dir, { noFail, note: res.note, noteTime: res.note?.time_sec });
        } else {
            console.log('[NO_MATCH]', dir, '— no note in window at', judgmentTime.toFixed(3));
            if (this.renderer && typeof this.renderer.triggerLaneFlash === 'function') { try { this.renderer.triggerLaneFlash(dir, 'OK'); } catch(_) {} }
        }
    }

    onArrowRelease(dir) { this.activeKeyMap[dir] = false; }

    update(dt) {
        if (!this.gameStarted || this.levelDone || this._pendingChart) return;
        const tVis = this.audioManager.getCurrentTime();
        const latencySec = (window.EDMSettings.latencyOffsetMs() || 0) / 1000; const tJudge = tVis + latencySec;
        const noFail = (window.EDMSettings && typeof window.EDMSettings.noFailEnabled === 'function') ? window.EDMSettings.noFailEnabled() : false;
        const bpm = (this.levelData && this.levelData.bpm) ? this.levelData.bpm : 120; const beatDur = 60 / bpm;
        this.autoMissTimer += dt;
        if (this.autoMissTimer >= 0.05) {
            let res; while ((res = this.spawner.autoMiss(tJudge))) {
                const note = res.note;
                
                // Start-of-song grace: suppress auto-miss scoring for first N beats or until first input
                const graceBeats = (window.EDMSettings && typeof window.EDMSettings.startGraceBeats === 'function') ? window.EDMSettings.startGraceBeats() : 0;
                const withinStartGrace = (!this._firstInputAtSec && (tVis < graceBeats * beatDur));

                // Classify against recent inputs
                const near = this._recentInputs.map(e => ({ e, dt: Math.abs(e.t - note.time_sec) })).filter(o => o.dt <= this._recentWindowSec).sort((a,b)=>a.dt-b.dt)[0];
                if (near) {
                    if (near.e.dir !== note.dir) {
                        console.log(`[MISS_CAUSE] WRONG_LANE probable: expected=${note.dir} got=${near.e.dir} dt=${Math.round(near.dt*1000)}ms`);
                        // Show quick guidance on expected lane
                        this._wrongLaneGuidance = { dir: note.dir, atMs: window.EDMUtils.now() };
                        if (this.renderer && typeof this.renderer.triggerLaneFlash === 'function') {
                            try { this.renderer.triggerLaneFlash(note.dir, 'OK'); } catch(_) {}
                        }
                    } else {
                        console.log(`[MISS_CAUSE] TIMING probable: pressed same lane but outside window dt=${Math.round(near.dt*1000)}ms`);
                    }
                } else { console.log('[MISS_CAUSE] NO_INPUT: no input near this note'); }

                // NEAR_HIT_AUTOMISS correlation
                const nearHit = this._recentHits.map(h => ({ h, dt: Math.abs(h.t - note.time_sec) })).filter(o => o.dt <= this._nearHitWindowSec).sort((a,b)=>a.dt-b.dt)[0];
                if (nearHit) {
                    console.warn(`[NEAR_HIT_AUTOMISS] missed ${note.dir} at ${note.time_sec.toFixed(3)}s within ${Math.round(nearHit.dt*1000)}ms of HIT ${nearHit.h.dir} at ${nearHit.h.t.toFixed(3)}s`);
                }

                if (withinStartGrace) {
                    this._handleMiss('autoMiss', note.dir, { noFail, visualOnly: true, reason: 'startGrace', note: note, noteTime: note.time_sec });
                } else {
                    this._handleMiss('autoMiss', note.dir, { noFail, note: note, noteTime: note.time_sec });
                }
            }
            this.autoMissTimer = 0;
        }
        this.spawner.update(tVis);
        if (this.spawner && typeof this.spawner.updateHoldNotes === 'function') {
            const results = this.spawner.updateHoldNotes(tJudge, this.activeKeyMap, this.scoreManager);
            if (results && results.length) {
                for (const r of results) {
                    const n = r.note; const x = this.spawner.noteLaneX[n.dir]; const y = this.spawner.yEnd;
                    if (r.type === 'holdFail') {
                        const holdGrace = (window.EDMSettings && typeof window.EDMSettings.holdFailGraceMs === 'function') ? window.EDMSettings.holdFailGraceMs() : 60;
                        const applyAtMs = window.EDMUtils.now() + Math.max(0, holdGrace);
                        this._pendingMissQueue.push({ source: 'holdFail', dir: n.dir, noFail: (window.EDMSettings && typeof window.EDMSettings.noFailEnabled === 'function') ? window.EDMSettings.noFailEnabled() : false, applyAtMs, note: n, noteTime: n.time_sec });
                        console.log(`[HOLD_GRACE] queued holdFail for ${n.dir} apply in ${holdGrace}ms`);
                    } else if (r.type === 'holdComplete') {
                        this.lastTimingHint = ''; this.lastTimingHintDir = ''; this.lastTimingHintAt = 0;
                        this.lastInputFeedback = 'HOLD BONUS'; this.lastInputFeedbackTime = window.EDMUtils.now();
                        if (this.scoreManager && typeof this.scoreManager.applyFlowFor === 'function') this.scoreManager.applyFlowFor('GOOD', { noFail: false });
                        if (this.particles) this.particles.spawnBurst(x, y, n.dir, 'OK');
                    }
                }
            }
        }

        // Process pending (grace-delayed) misses
        if (this._pendingMissQueue.length) {
            const nowMs = window.EDMUtils.now();
            for (let i = 0; i < this._pendingMissQueue.length; ) {
                const p = this._pendingMissQueue[i];
                if (nowMs >= p.applyAtMs) {
                    // Fix: If re-press detected in grace window, suppress holdFail
                    if (p.source === 'holdFail' && this.activeKeyMap[p.dir]) {
                        console.warn(`[HOLD_GRACE] holdFail suppressed by re-press dir=${p.dir}`);
                        // Mark the note as judged to prevent further processing
                        if (p.note) {
                            p.note.judged = true;
                            p.note.holdFailed = true;
                            const noteId = p.note.time_sec + '_' + p.note.dir;
                            this._missedNoteIds.add(noteId);
                        }
                    } else {
                        this._handleMiss(p.source, p.dir, { noFail: p.noFail, note: p.note, noteTime: p.noteTime });
                    }
                    this._pendingMissQueue.splice(i,1);
                } else {
                    i++;
                }
            }
        }

        if (this.renderer && typeof this.renderer.updateEffects === 'function') this.renderer.updateEffects(dt);
        if (this.scoreManager && typeof this.scoreManager.tickFlow === 'function') this.scoreManager.tickFlow(dt);
        if (this.scoreManager && typeof this.scoreManager.sampleFlow === 'function') this.scoreManager.sampleFlow(tVis);
    }

    render(ctx) {
        if (this.gameStarted && this.songLoaded && !this._pendingChart) {
            const t = this.audioManager.getCurrentTime();
            const shake = (this.renderer && typeof this.renderer.getShakeOffset === 'function') ? this.renderer.getShakeOffset() : { x:0, y:0 };
            ctx.save(); ctx.translate(shake.x|0, shake.y|0);
            const tier = this.scoreManager.getFlowTier(); const fever = this.scoreManager.isFeverActive();
            const flowBoost01 = Math.max(0, Math.min(1, (tier - 1) / 3));
            if (this.renderer && typeof this.renderer.setFlowBoost === 'function') this.renderer.setFlowBoost(flowBoost01);
            if (this.renderer && typeof this.renderer.setFeverTheme === 'function') this.renderer.setFeverTheme(fever ? 1 : 0);
            if (fever !== this._prevFever && this.renderer && typeof this.renderer.triggerCenterFlash === 'function') { this.renderer.triggerCenterFlash(fever ? 'FEVER' : 'FEVER_END'); this._prevFever = fever; }
            this._prevFlowTier = tier;
            this.renderer.renderBG(t);
            const bpm = (this.levelData && this.levelData.bpm) ? this.levelData.bpm : 120; const beatDur = 60 / bpm;
            const beatPhase = (t % beatDur) / beatDur; const measurePhase = ((t / beatDur) % 4) / 4;
            const feverBoost = (this.scoreManager && this.scoreManager.isFeverActive && this.scoreManager.isFeverActive()) ? 1.35 : 1.0;
            const pulseBeat = Math.exp(-8 * beatPhase) * 0.07 * (this._q && this._q.pulseMul ? this._q.pulseMul : 1) * feverBoost;
            const pulseMeasure = Math.exp(-6 * (measurePhase)) * 0.10 * (this._q && this._q.pulseMul ? this._q.pulseMul : 1) * feverBoost;
            const scale = 1 + Math.min(0.12 * feverBoost, pulseBeat + pulseMeasure);
            const alphaBoost = Math.min(0.25 * feverBoost, (pulseBeat * 0.8) + (pulseMeasure * 0.6));
            if (typeof this.renderer.setBeatPulse === 'function') { this.renderer.setBeatPulse({ scale, alphaBoost }); }
            const slice = this.spawner.getActiveSlice();
            this.renderer.renderNoteLanes();
            const holdProgByDir = { left: 0, down: 0, up: 0, right: 0 };
            if (slice && slice.notes && slice.notes.length) {
                const dirs = ['left','down','up','right'];
                for (const d of dirs) {
                    for (let i = slice.startIdx || 0; i < slice.notes.length; i++) {
                        const n = slice.notes[i]; if (!n || n.dir !== d) continue;
                        if (n.type === 'hold' && n.hit && !n.judged) {
                            const dur = Math.max(0.001, n.end_sec - n.time_sec);
                            const prog = (t - (n.holdStartSec || n.time_sec)) / dur;
                            holdProgByDir[d] = Math.max(0, Math.min(1, prog)); break;
                        }
                        if (n.time_sec - t > 1.5) break;
                    }
                }
            }
            this.renderer.renderTargets(['left','down','up','right'], this.activeKeyMap, this.spawner.noteLaneX, this.spawner.yEnd, holdProgByDir);
            this.renderer.renderNotes(slice.notes, t, this.spawner.getFallTime(), slice.startIdx);
            if (this.particles && typeof this.particles.render === 'function') { this.particles.render(ctx); }
            if (this.renderer && typeof this.renderer.renderCenterFlash === 'function') this.renderer.renderCenterFlash();
            this.renderer.renderCombo(this.scoreManager.getCombo(), ctx.canvas.width/2, window.main.yStart-35);
            if (this.lastInputFeedback && window.EDMUtils.now()-this.lastInputFeedbackTime < 750) { this.renderer.renderFeedback(this.lastInputFeedback, ctx.canvas.width/2, window.main.yStart-65); }
            if (this.lastTimingHint && window.EDMUtils.now() - this.lastTimingHintAt < 420) {
                const dir = this.lastTimingHintDir; const x = this.spawner.noteLaneX[dir]; const y = this.spawner.yEnd + Math.max(24, Math.round(ctx.canvas.height * 0.075));
                if (this.renderer && typeof this.renderer.renderTimingHint === 'function') this.renderer.renderTimingHint(this.lastTimingHint, dir, x, y);
            }
            // Render wrong-lane guidance briefly
            if (this._wrongLaneGuidance && (window.EDMUtils.now() - this._wrongLaneGuidance.atMs) < 450) {
                const dir = this._wrongLaneGuidance.dir;
                const x = this.spawner.noteLaneX[dir];
                const y = this.spawner.yEnd + Math.max(34, Math.round(ctx.canvas.height * 0.085));
                const arrow = dir === 'left' ? '←' : dir === 'right' ? '→' : dir === 'up' ? '↑' : '↓';
                if (this.renderer && typeof this.renderer.renderTimingHint === 'function') this.renderer.renderTimingHint(`TRY ${arrow}`, dir, x, y);
            } else if (this._wrongLaneGuidance) {
                this._wrongLaneGuidance = null;
            }

            ctx.restore();
        } else {
            this.renderer.renderBG(null);
            this.renderer.renderNoteLanes();
            this.renderer.renderTargets(['left','down','up','right'], this.activeKeyMap, window.main.noteLaneX, window.main.yEnd, null);
            const fs = Math.max(28, Math.floor(ctx.canvas.width * 0.04));
            if (this._pendingChart) {
                ctx.save(); ctx.font = `900 ${fs}px Orbitron, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
                ctx.shadowColor = 'hsl(260,100%,90%)'; ctx.shadowBlur = fs * 0.4; ctx.lineWidth = Math.max(1, Math.round(fs * 0.08)); ctx.strokeStyle = 'rgba(0,0,0,0.35)';
                const msg = 'Analyzing song...'; ctx.strokeText(msg, ctx.canvas.width/2, ctx.canvas.height/2+38); ctx.fillText(msg, ctx.canvas.width/2, ctx.canvas.height/2+38);
                ctx.restore();
            } else if (!this.songLoaded) {
                ctx.save(); ctx.font = `900 ${fs}px Orbitron, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
                ctx.shadowColor = 'hsl(260,100%,90%)'; ctx.shadowBlur = fs * 0.4; ctx.lineWidth = Math.max(1, Math.round(fs * 0.08)); ctx.strokeStyle = 'rgba(0,0,0,0.35)';
                const msg = 'Loading...'; ctx.strokeText(msg, ctx.canvas.width/2, ctx.canvas.height/2+38); ctx.fillText(msg, ctx.canvas.width/2, ctx.canvas.height/2+38);
                ctx.restore();
            }
        }
        this.hud.render(ctx, this.scoreManager, this.levelData);
    }

    handleInput(e) { if (e.type === 'keydown' && e.code === 'Escape') { if (!this.levelDone) this._pauseGame(); } }
    _pauseGame() { this.audioManager.pause(); this.stateManager.switchState('pause', this.levelIdx, this.spawner, this.audioManager.getCurrentTime(), this.scoreManager); }
    _showGameOver() { this.stateManager.switchState('gameover', this.levelIdx, this.scoreManager); }

    onQualityTierChanged(settings, tier) {
        this._q = settings || this._q;
        if (this.hud && typeof this.hud.setQualitySettings === 'function') this.hud.setQualitySettings(this._q);
        if (this.particles && typeof this.particles.setQualitySettings === 'function') this.particles.setQualitySettings(this._q);
        try { window.dispatchEvent(new Event('resize')); } catch(_){}
    }
}
window.EDMGameScene = EDMGameScene;