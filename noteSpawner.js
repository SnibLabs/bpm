class EDMNoteSpawner {
    constructor(levelData, noteLaneX, yStart, yEnd) {
        this.chart = levelData.chart || [];
        this.notes = [];
        this.noteLaneX = noteLaneX;
        this.yStart = yStart;
        this.yEnd = yEnd;
        const speed = (window.EDMSettings && typeof window.EDMSettings.speedMod === 'function') ? window.EDMSettings.speedMod() : 1.0;
        const baseFall = 1.2; // seconds from yStart to yEnd at 1.0x
        this.fallTime = baseFall / Math.max(0.5, Math.min(2.0, speed));
        this.startIdx = 0;   // rolling index into notes array
        this._preloadNotes();
        
        // Debug tracking for miss analysis
        this.judgments = [];
    }

    _preloadNotes() {
        try {
            if (Array.isArray(this.chart)) {
                this.chart.sort((a, b) => (Number(a && a.time) || 0) - (Number(b && b.time) || 0));
            }
        } catch(_) {}

        const tmp = [];
        const dirs = { left:1, right:1, up:1, down:1 };
        let skipped = 0;
        for (const note of this.chart) {
            if (!note) { skipped++; continue; }
            const dir = String(note.dir || '').toLowerCase();
            const time = Number(note.time);
            const type = (note.type === 'hold' || note.type === 'tap') ? note.type : (Number(note.duration) > 0 ? 'hold' : 'tap');
            const duration = Math.max(0, Number(note.duration) || 0);
            if (!dirs[dir] || !Number.isFinite(time)) { skipped++; continue; }
            const n = new window.EDMNoteEntity(dir, time, this.yStart, this.yEnd, type, duration);
            n.x = this.noteLaneX[dir];
            if (!Number.isFinite(n.x)) { skipped++; continue; }
            tmp.push(n);
        }
        if (skipped > 0) {
            console.warn('[Spawner] Skipped', skipped, 'malformed notes during preload');
        }

        tmp.sort((a,b)=> a.time_sec - b.time_sec);

        const EPS = 0.03;
        const lastKeptTime = { left: -Infinity, down: -Infinity, up: -Infinity, right: -Infinity };
        const dedup = [];
        for (let i = 0; i < tmp.length; i++) {
            const n = tmp[i];
            const dir = n.dir;
            const dt = Math.abs(n.time_sec - lastKeptTime[dir]);
            if (dt <= EPS) continue;
            lastKeptTime[dir] = n.time_sec;
            dedup.push(n);
        }

        const pruneOverlaps = (window.EDMSettings && window.EDMSettings.noOverlapsDuringHoldsEnabled && window.EDMSettings.noOverlapsDuringHoldsEnabled());
        const holdEndByDir = { left: -Infinity, down: -Infinity, up: -Infinity, right: -Infinity };
        const out = [];
        let droppedOverlap = 0;
        for (let i = 0; i < dedup.length; i++) {
            const n = dedup[i];
            const dir = n.dir;
            const t = n.time_sec;
            if (pruneOverlaps && t < holdEndByDir[dir] - 0.0005) { droppedOverlap++; continue; }
            out.push(n);
            if (pruneOverlaps && n.type === 'hold') {
                holdEndByDir[dir] = Math.max(holdEndByDir[dir], n.end_sec + Math.max(0.05, (n.end_sec - n.time_sec) * 0.1));
            }
        }
        if (pruneOverlaps && droppedOverlap > 0) {
            console.warn('[Spawner] Pruned', droppedOverlap, 'notes that overlapped active holds');
        }

        this.notes = out;
        this.startIdx = 0;
        console.log('[Spawner] Final chart:', this.notes.length, 'notes (taps:', this.notes.filter(n=>n.type!=='hold').length, 'holds:', this.notes.filter(n=>n.type==='hold').length, ')');
    }

    setGeometry(noteLaneX, yStart, yEnd) {
        this.noteLaneX = noteLaneX;
        this.yStart = yStart;
        this.yEnd = yEnd;
        for (let i = 0; i < this.notes.length; i++) {
            const n = this.notes[i];
            n.x = this.noteLaneX[n.dir];
            n.yStart = this.yStart;
            n.yEnd = this.yEnd;
        }
    }

    update(currentSongTime) {
        const windowSec = (window.EDMUtils.getTimingWindows().ok || 140) / 1000;
        const dropAfter = windowSec * 1.2;
        while (this.startIdx < this.notes.length) {
            const n = this.notes[this.startIdx];
            if (n.judged === true) { this.startIdx++; continue; }
            const refTime = (n.type === 'hold') ? n.end_sec : n.time_sec;
            if ((currentSongTime - refTime) > dropAfter) this.startIdx++; else break;
        }
    }

    getActiveNotes() { return this.notes; }
    getActiveSlice() { return { notes: this.notes, startIdx: this.startIdx }; }
    getFallTime() { return this.fallTime; }

    judgeInput(dir, currentSongTime) {
        const windowSec = (window.EDMUtils.getTimingWindows().ok || 140) / 1000;
        const len = this.notes.length;
        const start = this.startIdx;
        
        const candidates = [];
        const nearbyNotes = [];
        
        for (let i = start; i < len; i++) {
            const n = this.notes[i];
            if (n.dir !== dir || n.judged) continue;
            if (n.type === 'hold' && n.hit) continue;
            const delta = n.time_sec - currentSongTime; // + early, - late
            const absDelta = Math.abs(delta);
            if (absDelta <= windowSec * 2) {
                nearbyNotes.push({
                    time: n.time_sec.toFixed(3),
                    dir: n.dir,
                    delta: delta.toFixed(3),
                    absDelta: absDelta.toFixed(3),
                    inWindow: absDelta <= windowSec
                });
            }
            if (absDelta <= windowSec) {
                candidates.push({ note: n, delta, absDelta });
            }
            if (delta < -windowSec * 2) break;
        }
        console.log(`[JUDGE_DEBUG] ${dir} at ${currentSongTime.toFixed(3)}:`);
        console.log(`  - Window: ±${(windowSec*1000).toFixed(0)}ms`);
        console.log(`  - Nearby notes:`, nearbyNotes);
        console.log(`  - Candidates:`, candidates.length);
        
        if (candidates.length === 0) {
            // Wrong-lane heuristic: was there a candidate in another lane within the window?
            let wrongLaneBest = null;
            for (let i = start; i < len; i++) {
                const n = this.notes[i];
                if (n.judged) continue;
                if (n.type === 'hold' && n.hit) continue;
                const delta = n.time_sec - currentSongTime;
                const absDelta = Math.abs(delta);
                if (absDelta <= windowSec) {
                    if (!wrongLaneBest || absDelta < wrongLaneBest.absDelta) {
                        wrongLaneBest = { note: n, delta, absDelta };
                    }
                }
                if (delta < -windowSec * 2) break;
            }
            if (wrongLaneBest && wrongLaneBest.note.dir !== dir) {
                console.log(`[JUDGE_DEBUG] WRONG_LANE candidate at time=${wrongLaneBest.note.time_sec.toFixed(3)} dir=${wrongLaneBest.note.dir} delta=${(wrongLaneBest.delta*1000).toFixed(0)}ms`);
                this.judgments.push({ type: 'WRONG_LANE', dir, time: currentSongTime, result: wrongLaneBest });
            }

            // Look for notes that are now too late in this lane
            for (let i = start; i < len; i++) {
                const n = this.notes[i];
                if (n.dir !== dir || n.judged) continue;
                if (n.type === 'hold' && n.hit) continue;
                const delta = n.time_sec - currentSongTime;
                if (delta < -windowSec && !n.judged) {
                    n.judged = true; n.hit = false;
                    console.log(`[JUDGE_DEBUG] Late miss: note at ${n.time_sec.toFixed(3)}, delta ${(delta*1000).toFixed(0)}ms`);
                    const res = { note: n, delta, miss: true };
                    this.judgments.push({ type: 'INPUT', dir, time: currentSongTime, result: res });
                    return res;
                }
                if (delta > windowSec) break;
            }
            console.log(`[JUDGE_DEBUG] No match found`);
            this.judgments.push({ type: 'INPUT', dir, time: currentSongTime, result: null });
            return null;
        }
        candidates.sort((a, b) => a.absDelta - b.absDelta);
        const best = candidates[0];
        const target = best.note;
        const delta = best.delta;
        console.log(`[JUDGE_DEBUG] Hit! Best candidate: time=${target.time_sec.toFixed(3)}, delta=${(delta*1000).toFixed(0)}ms`);
        target.hit = true;
        if (target.type === 'tap') {
            target.judged = true;
        } else {
            target.holdActive = true;
            target.holdStartSec = currentSongTime;
            target.holdingNow = true;
            target.lastHoldTickSec = null;
        }
        const result = { note: target, delta };
        this.judgments.push({ type: 'INPUT', dir, time: currentSongTime, result });
        return result;
    }

    autoMiss(currentSongTime) {
        const windowSec = (window.EDMUtils.getTimingWindows().ok || 140) / 1000;
        for (let i = this.startIdx; i < this.notes.length; i++) {
            const note = this.notes[i];
            // Fix: Skip already processed notes to prevent duplicate autoMiss
            if (note.autoMissed || note.judged) continue;
            if (!note.hit && (currentSongTime - note.time_sec) > windowSec) {
                // Fix: Mark as judged and autoMissed immediately to prevent duplicate processing
                note.judged = true; 
                note.hit = false;
                note.autoMissed = true; // Track auto-miss state
                const result = { note, delta: currentSongTime - note.time_sec, miss: true, autoMissed: true };
                console.log(`[AUTO_MISS] ${note.dir} at ${note.time_sec.toFixed(3)}, current ${currentSongTime.toFixed(3)}, delta ${(result.delta*1000).toFixed(0)}ms`);
                this.judgments.push({ type: 'AUTO_MISS', dir: note.dir, time: currentSongTime, result });
                return result;
            }
            if (note.time_sec - currentSongTime > windowSec) break;
        }
        return null;
    }

    updateHoldNotes(currentSongTime, activeKeyMap, scoreManager) {
        const results = [];
        const w = window.EDMUtils.getTimingWindows();
        const diff = (window.EDMSettings && window.EDMSettings.difficulty ? window.EDMSettings.difficulty() : 'normal').toLowerCase();
        const baseGrace = (diff === 'easy') ? 0.09 : (diff === 'hard') ? 0.035 : 0.06;
        const grace = Math.min(baseGrace, (w.good || 90) / 1000 * 0.6);
        const tickInterval = (diff === 'easy') ? 0.12 : (diff === 'hard') ? 0.08 : 0.10;
        const tickPoints = (diff === 'hard') ? 1 : 2;
        const noFail = (window.EDMSettings && typeof window.EDMSettings.noFailEnabled === 'function') ? window.EDMSettings.noFailEnabled() : false;

        for (let i = this.startIdx; i < this.notes.length; i++) {
            const n = this.notes[i];
            if (n.type !== 'hold' || n.judged === true) continue;
            if (!n.hit) continue;
            const holding = !!activeKeyMap[n.dir];
            n.holdingNow = holding;
            if (!holding && currentSongTime < (n.end_sec - grace)) {
                // Fix: Prevent duplicate hold fail processing
                if (!n.holdFailed && !n.judged) {
                    n.holdFailed = true; n.holdFailSec = currentSongTime; n.judged = true;
                    results.push({ type: 'holdFail', note: n });
                }
                continue;
            }
            if (holding && currentSongTime >= Math.max(n.time_sec - grace, (n.holdStartSec || n.time_sec) - grace) && currentSongTime < (n.end_sec - grace)) {
                if (n.lastHoldTickSec == null) {
                    n.lastHoldTickSec = currentSongTime;
                } else if ((currentSongTime - n.lastHoldTickSec) >= tickInterval) {
                    if (scoreManager && typeof scoreManager.addBonus === 'function') scoreManager.addBonus(tickPoints);
                    const intervals = Math.floor((currentSongTime - n.lastHoldTickSec) / tickInterval);
                    n.lastHoldTickSec += intervals * tickInterval;
                }
            }
            if (currentSongTime >= (n.end_sec - grace)) {
                if (holding || currentSongTime >= n.end_sec) {
                    n.holdComplete = true; n.judged = true; n.holdingNow = false;
                    if (scoreManager && typeof scoreManager.addBonus === 'function') scoreManager.addBonus(50);
                    results.push({ type: 'holdComplete', note: n });
                }
            }
        }
        return results;
    }
    
    getDebugInfo() {
        const activeNotes = this.notes.slice(this.startIdx).filter(n => !n.judged).slice(0, 10);
        return {
            judgments: this.judgments.slice(-40),
            activeNotes: activeNotes.map(n => ({
                dir: n.dir,
                time: n.time_sec.toFixed(3),
                type: n.type,
                judged: n.judged,
                hit: n.hit
            })),
            startIdx: this.startIdx,
            totalNotes: this.notes.length,
            fallTime: this.fallTime
        };
    }
}
window.EDMNoteSpawner = EDMNoteSpawner;