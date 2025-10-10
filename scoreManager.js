class EDMScoreManager {
    constructor() {
        this.reset();
    }
    reset() {
        this.score = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.hits = { PERFECT: 0, GREAT: 0, GOOD: 0, OK: 0, MISS: 0 };
        this.bonus = 0; // hold bonuses etc (does not affect combo)
        // Flow / Fever state
        this.flow = 0;            // 0..100
        this.flowTier = 1;        // 1..4 based on flow thresholds
        this.feverActive = false;
        this.feverTimeLeft = 0;   // seconds
        this._flowDecayPerSec = 9; // drains when not hitting (percent per second)
        this._feverDuration = 10;  // seconds
        // Flow timeline sampling
        this._flowSamples = [];   // { t: seconds, flow: 0..100, tier: 1..4, fever: bool }
        this._lastSampleSec = -1;
        this._sampleIntervalSec = 0.25; // sample 4x per second
    }

    // Flow thresholds -> tier
    _tierForFlow(flow) {
        if (flow >= 80) return 4;
        if (flow >= 50) return 3;
        if (flow >= 25) return 2;
        return 1;
    }

    // Apply flow changes per judgment
    applyFlowFor(label, options={}) {
        const noFail = !!options.noFail;
        let delta = 0;
        switch(label) {
            case 'PERFECT': delta = 10; break;
            case 'GREAT':   delta = 7;  break;
            case 'GOOD':    delta = 3;  break;
            case 'OK':      delta = 1;  break;
            case 'MISS':    delta = noFail ? 0 : -12; break;
        }
        this.flow = Math.max(0, Math.min(100, this.flow + delta));
        const prevTier = this.flowTier;
        this.flowTier = this._tierForFlow(this.flow);
        // Auto-activate Fever when fully charged
        if (!this.feverActive && this.flow >= 100) {
            this.feverActive = true;
            this.feverTimeLeft = this._feverDuration;
        }
        return (this.flowTier !== prevTier);
    }

    // Time-based decay and fever countdown (call from game loop)
    tickFlow(dtSec) {
        // Fever countdown
        if (this.feverActive) {
            this.feverTimeLeft -= dtSec;
            if (this.feverTimeLeft <= 0) {
                this.feverActive = false;
                this.feverTimeLeft = 0;
            }
        } else {
            // Decay only when not in fever
            if (dtSec > 0) {
                this.flow = Math.max(0, this.flow - this._flowDecayPerSec * dtSec);
                this.flowTier = this._tierForFlow(this.flow);
            }
        }
    }

    // Sample flow timeline at given song time (seconds)
    sampleFlow(songTimeSec) {
        if (typeof songTimeSec !== 'number' || !isFinite(songTimeSec) || songTimeSec < 0) return;
        if (this._lastSampleSec < 0 || songTimeSec - this._lastSampleSec >= this._sampleIntervalSec) {
            this._lastSampleSec = songTimeSec;
            this._flowSamples.push({ t: songTimeSec, flow: this.getFlowPercent(), tier: this.getFlowTier(), fever: this.isFeverActive() });
            if (this._flowSamples.length > 2000) this._flowSamples.shift(); // cap for very long songs
        }
    }

    getFlowTimeline() { return this._flowSamples.slice(); }

    // Flow-augmented multiplier (fever adds +1 tier up to 5x cap)
    getMultiplier() {
        const base = this.flowTier || 1;
        const bonus = this.feverActive ? 1 : 0;
        return Math.min(5, base + bonus);
    }

    // Scoring
    addHit(label) {
        if (label === 'MISS') {
            this.combo = 0;
        } else {
            this.combo++;
            this.maxCombo = Math.max(this.combo, this.maxCombo);
        }
        this.hits[label] = (this.hits[label] || 0) + 1;
        const base = window.EDMUtils.accuracyScore(label);
        const mult = this.getMultiplier();
        this.score += Math.floor(base * mult);
    }
    addBonus(points) {
        const p = Math.max(0, Math.floor(points||0));
        this.bonus += p;
        this.score += p;
    }

    // HUD helpers
    getFlowPercent() { return Math.max(0, Math.min(100, this.flow)); }
    getFlowTier() { return this.flowTier || 1; }
    isFeverActive() { return !!this.feverActive; }
    getFeverTimeLeft() { return Math.max(0, this.feverTimeLeft || 0); }

    getScore() { return this.score; }
    getCombo() { return this.combo; }
    getMaxCombo() { return this.maxCombo; }
    getHits() { return Object.assign({}, this.hits); }
    getTotalNotesJudged() {
        return (this.hits.PERFECT|0) + (this.hits.GREAT|0) + (this.hits.GOOD|0) + (this.hits.OK|0) + (this.hits.MISS|0);
    }

    // Performance percent (normalized accuracy from judgments only, 0..100)
    getAccuracy() {
        const total = this.getTotalNotesJudged();
        if (total === 0) return 0;
        const maxPer = window.EDMUtils.accuracyScore('PERFECT');
        const earned = (this.hits.PERFECT|0) * window.EDMUtils.accuracyScore('PERFECT')
                    + (this.hits.GREAT|0)   * window.EDMUtils.accuracyScore('GREAT')
                    + (this.hits.GOOD|0)    * window.EDMUtils.accuracyScore('GOOD')
                    + (this.hits.OK|0)      * window.EDMUtils.accuracyScore('OK');
        return (earned / (total * maxPer)) * 100;
    }

    // Letter grade (retained for compatibility)
    getGrade() {
        const acc = this.getAccuracy();
        if (acc >= 98) return 'S';
        if (acc >= 90) return 'A';
        if (acc >= 80) return 'B';
        if (acc >= 70) return 'C';
        return 'D';
    }

    // Medal ranking (friendlier end-user display)
    getMedal() {
        const acc = this.getAccuracy();
        const th = (window.EDMSettings && typeof window.EDMSettings.medalThresholds === 'function') ? window.EDMSettings.medalThresholds() : { gold:75, silver:60, bronze:45 };
        if (acc >= th.gold) return 'GOLD';
        if (acc >= th.silver) return 'SILVER';
        if (acc >= th.bronze) return 'BRONZE';
        return 'NONE';
    }
    getMedalProgress() {
        const acc = this.getAccuracy();
        const th = (window.EDMSettings && typeof window.EDMSettings.medalThresholds === 'function') ? window.EDMSettings.medalThresholds() : { gold:75, silver:60, bronze:45 };
        const targets = [ { name:'GOLD', v: th.gold }, { name:'SILVER', v: th.silver }, { name:'BRONZE', v: th.bronze } ].sort((a,b)=>a.v-b.v);
        for (let i=0;i<targets.length;i++) {
            if (acc < targets[i].v) return { current: acc, next: targets[i].name, need: Math.max(0, targets[i].v - acc) };
        }
        return { current: acc, next: null, need: 0 };
    }
}
window.EDMScoreManager = EDMScoreManager;