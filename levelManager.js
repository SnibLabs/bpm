class EDMLevelManager {
    constructor() {
        this.levels = [];
        this._initLevels();
        this._beatWorker = null;
        this._chartCacheVersion = 5; // bumped to ensure hold-overlap pruning after cache
    }
    async _initLevels() {
        const baseBPM = [120, 128, 132, 140, 145, 150, 158, 168, 175, 180];
        // Desired titles for levels 1..10
        const titles = [
            'Scatman',
            'Thee Must Bump',
            'Dancing with a memory',
            'Mind Empty as my Heart',
            'Thank You Raiden',
            'Good Witch',
            'Hamiltonian Nicolas Cage',
            'Testify',
            'Into the Void',
            'Night Flowers'
        ];
        // Centralized song URL mapping for clarity and maintainability
        const songUrls = {
            0: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/4c316196-6ad5-4ff9-91e4-641cc81ba085.mp3",
            1: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/276837fc-8a7a-4efc-befc-664f1e23b561.mp3",
            2: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/7952faca-3438-45a3-b811-82bc39731dda.mp3",
            3: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/1d06aaad-e41b-4d6e-8be9-66f219fb9b2f.mp3",
            4: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/40d4255c-0816-4f20-a088-0aa9eb7234fb.mp3",
            5: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/2c32376b-9ed7-4bef-ac23-0e3f878a111a.mp3",
            6: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/1fc3cdf6-8166-48ff-abac-4aad9b9c75a5.mp3",
            7: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/59dd2697-ceaa-4f7e-844e-d87d70063124.mp3",
            8: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/bd689a1d-6c82-4f85-a5d2-e1bdf7d99595.mp3",
            9: "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/audio-assets/6f1edf47-be71-4c38-9203-26202e227b0a/13a6dfbe-18c0-4c50-9d80-2b31834e9834.mp3"
        };
        for (let i = 0; i < 10; ++i) {
            this.levels.push({
                id: i + 1,
                name: titles[i] || `EDM Anthem ${i + 1}`,
                bpm: (i === 2) ? 132 : (i === 3 ? 140 : baseBPM[i]),
                songUrl: songUrls[i] || `assets/songs/song${i + 1}.mp3`,
                chart: [],
                difficultyLevel: i + 1, // 1..10
                // Per-level cover art (Levels 1–10 set)
                coverArt: (i === 0)
                    ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/scatgirl_1758266090195.png"
                    : (i === 1)
                        ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/shakes_1758266682532.png"
                        : (i === 2)
                            ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/dance_1758267235759.png"
                            : (i === 3)
                                ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/Mind_empty_1758268113030.png"
                                : (i === 4)
                                    ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/thanks_1758269147050.png"
                                    : (i === 5)
                                        ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/mk_1758270127180.png"
                                        : (i === 6)
                                            ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/hamil_1758271154694.png"
                                            : (i === 7)
                                                ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/flower_1758271045053.png"
                                                : (i === 8)
                                                    ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/void_1758270655074.png"
                                                    : (i === 9)
                                                        ? "https://dcnmwoxzefwqmvvkpqap.supabase.co/storage/v1/object/public/sprite-studio-exports/6f1edf47-be71-4c38-9203-26202e227b0a/library/funky_1758271845886.png"
                                                        : null
            });
        }
    }

    _getBeatWorker() {
        try {
            if (!this._beatWorker) {
                this._beatWorker = new Worker('beatWorker.js');
            }
            return this._beatWorker;
        } catch (e) {
            return null;
        }
    }

    // Analyze beats using a Web Worker when available (fallback to main thread)
    async analyzeBeats(audioBuffer) {
        const worker = this._getBeatWorker();
        const frameSize = 1024;
        const hopSize = 512;
        const channel = audioBuffer.getChannelData(0);
        const sampleRate = audioBuffer.sampleRate;

        if (worker && channel && channel.buffer) {
            const channelCopy = new Float32Array(channel.length);
            channelCopy.set(channel);
            const transferable = channelCopy.buffer;
            const payload = { channelDataBuffer: transferable, sampleRate, frameSize, hopSize };
            const result = await new Promise((resolve) => {
                let resolved = false;
                const onMsg = (e) => {
                    if (resolved) return;
                    resolved = true;
                    worker.removeEventListener('message', onMsg);
                    worker.removeEventListener('error', onErr);
                    resolve(e.data && e.data.beatTimes ? e.data.beatTimes : []);
                };
                const onErr = () => {
                    if (resolved) return;
                    resolved = true;
                    worker.removeEventListener('message', onMsg);
                    worker.removeEventListener('error', onErr);
                    resolve(null);
                };
                worker.addEventListener('message', onMsg);
                worker.addEventListener('error', onErr);
                try {
                    worker.postMessage(payload, [transferable]);
                } catch (e) {
                    resolve(null);
                }
            });
            if (result && Array.isArray(result)) {
                console.info('[Chart] Worker analysis succeeded with', result.length, 'peaks');
                return result;
            }
            console.warn('[Chart] Worker analysis failed; falling back to main-thread energy analysis');
            // fall through to main-thread analysis if worker fails
        }

        // Main-thread fallback (same logic as before)
        const energies = [];
        for (let i = 0; i < channel.length - frameSize; i += hopSize) {
            let sum = 0;
            for (let j = 0; i + j < channel.length && j < frameSize; ++j) {
                const val = channel[i + j];
                sum += val * val;
            }
            energies.push(sum / frameSize);
        }
        const localAvgWindow = 43;
        const localAvg = new Float32Array(energies.length);
        for (let i = 0; i < energies.length; ++i) {
            let sum = 0;
            let count = 0;
            const start = Math.max(0, i - localAvgWindow);
            const end = Math.min(energies.length, i + localAvgWindow);
            for (let j = start; j < end; ++j) {
                sum += energies[j];
                count++;
            }
            localAvg[i] = sum / count;
        }
        const beatTimes = [];
        let lastBeatTime = -Infinity;
        const thresholdMul = 1.3;
        for (let i = 0; i < energies.length; ++i) {
            if (energies[i] > thresholdMul * localAvg[i]) {
                const t = (i * hopSize) / sampleRate;
                if (t - lastBeatTime > 0.18) {
                    beatTimes.push(t);
                    lastBeatTime = t;
                }
            }
        }
        console.info('[Chart] Main-thread analysis produced', beatTimes.length, 'candidate beats');
        return beatTimes;
    }

    _generateChartFromBeats(beatTimes, levelIdx = 0) {
        const directions = ['up', 'down', 'left', 'right'];
        const chart = [];
        if (levelIdx === 0) {
            // Legacy path retained as fallback; main path uses EDMChartAudit now
            for (let i = 0, j = 0; i < beatTimes.length; ++i) {
                if (i % 2 !== 0) continue;
                const t = beatTimes[i];
                if (t < 1.0) continue;
                const dir = directions[Math.floor(Math.random() * directions.length)];
                chart.push({ time: t, dir });
                j++;
            }
            console.info('[Chart] Fallback legacy generator produced', chart.length, 'notes for level', levelIdx);
            return chart;
        } else if (levelIdx === 1) {
            let j = 0;
            for (let i = 0; i < beatTimes.length; ++i) {
                if (i % 3 === 2) continue;
                if (j % 4 === 0) {
                    this._currentMeasureDirs = this._shuffleDirections(directions);
                }
                const dir = this._currentMeasureDirs[j % 4];
                chart.push({ time: beatTimes[i], dir });
                j++;
            }
        } else if (levelIdx === 2) {
            let j = 0;
            for (let i = 0; i < beatTimes.length; ++i) {
                if (i % 4 === 3) continue;
                if (j % 4 === 0) {
                    this._currentMeasureDirs = this._shuffleDirections(directions);
                }
                const dir = this._currentMeasureDirs[j % 4];
                chart.push({ time: beatTimes[i], dir });
                j++;
            }
        } else if (levelIdx === 3) {
            let j = 0;
            for (let i = 0; i < beatTimes.length; ++i) {
                if (i % 8 === 7) continue;
                if (j % 4 === 0) {
                    this._currentMeasureDirs = this._shuffleDirections(directions);
                }
                const dir = this._currentMeasureDirs[j % 4];
                chart.push({ time: beatTimes[i], dir });
                j++;
            }
        } else {
            for (let i = 0; i < beatTimes.length; ++i) {
                chart.push({ time: beatTimes[i], dir: directions[Math.floor(Math.random() * 4)] });
            }
        }
        console.info('[Chart] Simple generator produced', chart.length, 'notes for level', levelIdx);
        return chart;
    }

    _shuffleDirections(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    _cacheKey(levelIdx) {
        const lvl = this.levels[levelIdx] || {};
        const url = (lvl.songUrl || '').slice(0, 256);
        const s = window.EDMSettings.get();
        const opts = levelIdx === 0 ? `${s.l1Density}|${s.noTripleJacks?'1':'0'}|${s.sectionsMode?'1':'0'}` : 'v0';
        return `edm.chartcache.v${this._chartCacheVersion}|${levelIdx}|${url}|${opts}`;
    }

    _decorateWithHolds(chart, bpm, difficulty) {
        if (!Array.isArray(chart) || chart.length === 0) return chart;
        // Sort by time to make pruning easier
        chart.sort((a,b)=> (a.time||0) - (b.time||0));
        const diff = (difficulty || (window.EDMSettings && window.EDMSettings.get().difficulty) || 'normal').toLowerCase();
        const ratio = diff === 'easy' ? 0.10 : (diff === 'hard' ? 0.22 : 0.16);
        const period = 60 / Math.max(30, Math.min(240, bpm || 120));
        const choices = [1, 1.5, 2];
        const weights = [0.6, 0.25, 0.15];
        const lastHoldEnd = { up: -Infinity, down: -Infinity, left: -Infinity, right: -Infinity };
        const minGap = period * 0.5; // require some gap before another hold in same lane
        const pruneOverlaps = (window.EDMSettings && window.EDMSettings.noOverlapsDuringHoldsEnabled && window.EDMSettings.noOverlapsDuringHoldsEnabled());

        // Build a new chart while optionally pruning overlaps within active holds
        const out = [];
        for (let i = 0; i < chart.length; i++) {
            const n = chart[i];
            if (!n || typeof n.time !== 'number' || !n.dir) continue;
            const dir = n.dir;
            const t = n.time;
            // If pruning is on and this note falls inside an active hold window on the same lane, skip it
            if (pruneOverlaps && t < lastHoldEnd[dir] - 0.0005) continue;

            // Decide if this note becomes a hold
            if (t < 1.5 || Math.random() > ratio) {
                out.push({ time: t, dir });
                continue;
            }

            // pick beats from weighted list
            const r = Math.random();
            let acc = 0; let beats = 1;
            for (let k = 0; k < choices.length; k++) {
                acc += weights[k];
                if (r <= acc) { beats = choices[k]; break; }
            }
            const dur = Math.max(0.25, Math.min(4, beats * period));
            out.push({ time: t, dir, type: 'hold', duration: dur });
            if (pruneOverlaps) lastHoldEnd[dir] = t + dur + minGap; // reserve lane until after hold ends plus small gap
        }
        return out;
    }

    async generateChartForLevel(levelIdx, audioBuffer) {
        const cacheKey = this._cacheKey(levelIdx);
        if (window.EDMSettings.cacheEnabled()) {
            const cached = window.EDMUtils.loadJSON(cacheKey, null);
            if (cached && cached.chart && Array.isArray(cached.chart) && cached.chart.length) {
                // Ensure no overlapping notes inside holds for cached charts when setting is enabled
                const settings = window.EDMSettings.get();
                const bpmApprox = (this.levels[levelIdx] && this.levels[levelIdx].bpm) ? this.levels[levelIdx].bpm : 120;
                let chart = cached.chart.slice();
                chart = this._decorateWithHolds(chart, Math.round(bpmApprox), settings.difficulty); // this may also prune overlaps
                window.EDMUtils.saveJSON(cacheKey, { bpm: cached.bpm || bpmApprox, phase: cached.phase || 0, chart });
                this.levels[levelIdx].chart = chart;
                if (cached.bpm) this.levels[levelIdx].bpm = cached.bpm;
                console.info('[Chart] Cache (re)decorated for level', levelIdx, '→ notes:', chart.length, 'holds:', chart.reduce((a,n)=>a+(n&&n.type==='hold'?1:0),0));
                return chart;
            }
        }

        // Analyze beats and fit BPM/phase using EDMRhythm
        const beatTimes = await this.analyzeBeats(audioBuffer);
        const duration = audioBuffer.duration || Math.max(60, (beatTimes && beatTimes[beatTimes.length-1]) || 120);
        let bpmUsed = this.levels[levelIdx].bpm || 120;
        let phase = 0;
        let grid = [];
        if (window.EDMRhythm && beatTimes && beatTimes.length >= 2) {
            const bpmEstimated = window.EDMRhythm.estimateBPM(beatTimes);
            // prefer given BPM if close, otherwise use estimate rounded
            bpmUsed = Math.abs(bpmEstimated - bpmUsed) < 6 ? bpmUsed : Math.round(bpmEstimated);
            const period = 60 / bpmUsed;
            phase = window.EDMRhythm.fitPhase(beatTimes, period);
            grid = window.EDMRhythm.buildBeatGrid(duration, period, phase);
            console.info('[Chart] Rhythm grid path → beats:', beatTimes.length, 'gridLen:', grid.length, 'bpmUsed:', bpmUsed.toFixed(0), 'phase:', phase.toFixed(3));
        } else {
            // Fallback: synthesize grid from stored BPM
            const period = 60 / bpmUsed;
            for (let t = 0; t <= duration; t += period) grid.push(t);
            console.warn('[Chart] Rhythm module unavailable or insufficient beats; synthesized grid using BPM', bpmUsed, 'len', grid.length);
        }

        // Difficulty plan and grid-based generation
        const settings = window.EDMSettings.get();
        const plan = (window.EDMChartAudit && typeof window.EDMChartAudit.planForLevel === 'function')
            ? window.EDMChartAudit.planForLevel(levelIdx, settings)
            : { subdiv: 1, density: 0.75, maxRepeat: 1, useSections: levelIdx===0, holds: 0.16 };
        let chart;
        if (window.EDMChartAudit && typeof window.EDMChartAudit.generateFromGrid === 'function') {
            chart = window.EDMChartAudit.generateFromGrid(grid, plan, duration, settings);
            console.info('[Chart] Audit generator produced', chart.length, 'notes for level', levelIdx);
        } else {
            // Fallback to old behavior if module is unavailable
            chart = this._generateChartFromBeats(beatTimes || grid, levelIdx);
        }

        // Post-process: inject holds according to difficulty and BPM (may prune overlaps depending on setting)
        chart = this._decorateWithHolds(chart, Math.round(bpmUsed), settings.difficulty);
        const holdCount = Array.isArray(chart) ? chart.reduce((a,n)=>a + (n && n.type==='hold' ? 1 : 0), 0) : 0;

        this.levels[levelIdx].chart = chart;
        this.levels[levelIdx].bpm = Math.round(bpmUsed);

        console.info('[Chart] Finalized level', levelIdx, '→ notes:', chart.length, 'holds:', holdCount, 'bpm:', this.levels[levelIdx].bpm);

        if (window.EDMSettings.cacheEnabled()) {
            window.EDMUtils.saveJSON(cacheKey, { bpm: this.levels[levelIdx].bpm, phase, chart });
        }
        return chart;
    }
    getLevel(idx) { return this.levels[idx]; }
    getLevels() { return this.levels; }
}
window.EDMLevelManager = EDMLevelManager;