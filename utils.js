window.EDMUtils = {
    lerp: function(a, b, t) { return a + (b - a) * t; },
    clamp: function(val, min, max) { return Math.max(min, Math.min(max, val)); },
    
    // UNIFIED TIMING: All timing now uses audio context time for consistency
    now: function() { 
        // Use audio context time when available for rhythm game precision
        if (window.main && window.main.audioManager && window.main.audioManager.audioCtx) {
            return window.main.audioManager.audioCtx.currentTime * 1000; // convert to ms
        }
        return performance.now(); 
    },
    
    // Get current song time using unified timing source
    getCurrentSongTime: function() {
        if (window.main && window.main.audioManager) {
            return window.main.audioManager.getCurrentTime();
        }
        return 0;
    },

    // Timing windows by difficulty (milliseconds). Tighter windows feel more demanding.
    getTimingWindows: function(difficulty) {
        const diff = (difficulty || (window.EDMSettings && window.EDMSettings.get().difficulty) || 'normal').toLowerCase();
        // thresholds: PERFECT, GREAT, GOOD, OK
        const byDiff = {
            easy:   { perfect: 30, great: 60,  good: 100, ok: 150 },
            normal: { perfect: 22, great: 45,  good: 90,  ok: 140 },
            hard:   { perfect: 16, great: 32,  good: 64,  ok: 100 }
        };
        return byDiff[diff] || byDiff.normal;
    },

    // Map absolute delta (ms) to accuracy label using current difficulty windows
    accuracyLabel: function(deltaMs) {
        const w = this.getTimingWindows();
        const abs = Math.abs(deltaMs);
        if (abs < w.perfect) return 'PERFECT';
        if (abs < w.great)   return 'GREAT';
        if (abs < w.good)    return 'GOOD';
        if (abs < w.ok)      return 'OK';
        return 'MISS';
    },

    // Points by accuracy
    accuracyScore: function(label) {
        switch(label) {
            case 'PERFECT': return 100;
            case 'GREAT':   return 70;
            case 'GOOD':    return 40;
            case 'OK':      return 10;
            case 'MISS':    return 0;
        }
        return 0;
    },

    // Color by direction (synthwave palette)
    arrowColor: function(dir) {
        if (dir === 'up')    return '#00f2fe';      // Neon cyan
        if (dir === 'down')  return '#f72585';      // Neon pink
        if (dir === 'left')  return '#7209b7';      // Neon purple
        if (dir === 'right') return '#ffe066';      // Neon yellow
        return '#fff';
    },

    // Safe localStorage helpers
    saveJSON: function(key, obj) {
        try { localStorage.setItem(key, JSON.stringify(obj)); } catch(e) {}
    },
    loadJSON: function(key, fallback=null) {
        try {
            const s = localStorage.getItem(key);
            return s ? JSON.parse(s) : fallback;
        } catch(e) { return fallback; }
    },

    // Basic mobile check for performance toggles
    isMobile: function() {
        const ua = navigator.userAgent || navigator.vendor || window.opera;
        return /android|iphone|ipad|ipod|mobile/i.test(ua);
    }
};

// Simple persistent game settings with sane defaults
(function(){
    const KEY = 'edm.settings.v1';
    const defaults = {
        l1Density: 'every',          // 'every' | 'everyOther'
        noTripleJacks: true,         // forbid three same-lane in a row
        sectionsMode: false,         // restrict lanes by sections (UD vs LR)
        difficulty: 'normal',        // 'easy' | 'normal' | 'hard'
        latencyOffsetMs: 0,          // global timing offset applied to judgment
        cacheEnabled: true,          // cache BPM/phase/chart for replays
        flashIntensity: 'high',      // 'off' | 'low' | 'high'
        // New accessibility/audio defaults
        cameraShakeEnabled: true,
        fxVolume: 0.8,               // global FX volume multiplier (0..1)
        stingerVolume: 0.8,          // stinger-specific volume (0..1)
        hapticsMode: 'off',          // 'off' | 'miss' | 'all'
        flashCooldownMs: 80,         // 60..100ms gate between flashes
        // New gameplay/options
        showEarlyLate: true,         // show EARLY/LATE hints under judgments
        noFail: false,               // do not penalize combo on miss
        speedMod: 1.0,               // 1.0 (default) | 1.1 (faster)
        // UI: nullable override for UI scale; null = Auto
        uiScaleOverride: null,       // number in [0.8, 1.4] or null
        // Performance: optional mode that prefers stability
        performanceMode: false,      // when true, may trim effects/force medium tier on mobile
        // Debug: judgment logging for troubleshooting
        judgmentDebug: false,        // when true, enables console logging in noteSpawner
        // Gameplay safety: prune notes inside active holds on same lane
        noOverlapsDuringHolds: true,
        // Input dedup safety net (optional)
        inputDedupEnabled: false,
        inputDedupMs: 25,
        // Near-hit auto-miss correlation window (ms)
        nearHitAutoMissMs: 180,
        // Debug: visual-only MISS (for testing if visuals confuse accuracy)
        debugVisualOnlyMiss: false,
        // Leniency: suppress early auto-miss scoring for first N beats or until first input
        startGraceBeats: 2,
        // Leniency: delay and potentially cancel holdFail scoring if re-press detected quickly
        holdFailGraceMs: 60,
        // Ranking display mode: 'medal' | 'letter'
        rankingMode: 'medal',
        // Medal thresholds (by performance percent = normalized accuracy)
        medalThresholds: { gold: 75, silver: 60, bronze: 45 }
    };
    function load() {
        const s = window.EDMUtils.loadJSON(KEY, {});
        return Object.assign({}, defaults, s||{});
    }
    let state = load();
    const EDMSettings = {
        get() { return state; },
        set(partial) { state = Object.assign({}, state, partial||{}); window.EDMUtils.saveJSON(KEY, state); },
        reset() { state = Object.assign({}, defaults); window.EDMUtils.saveJSON(KEY, state); },
        // convenience getters
        l1Density() { return state.l1Density; },
        noTripleJacks() { return !!state.noTripleJacks; },
        sectionsMode() { return !!state.sectionsMode; },
        difficulty() { return state.difficulty || 'normal'; },
        latencyOffsetMs() {
            const raw = +state.latencyOffsetMs || 0;
            return Math.max(-200, Math.min(200, raw));
        },
        cacheEnabled() { return !!state.cacheEnabled; },
        flashIntensity() { return (state.flashIntensity || 'high').toLowerCase(); },
        cameraShakeEnabled() { return state.cameraShakeEnabled !== false; },
        fxVolume() { return Math.max(0, Math.min(1, +state.fxVolume || 0)); },
        stingerVolume() { return Math.max(0, Math.min(1, +state.stingerVolume || 0)); },
        hapticsMode() { return (state.hapticsMode || 'off'); },
        flashCooldownMs() { return Math.max(60, Math.min(100, +state.flashCooldownMs || 80)); },
        // new getters
        showEarlyLateEnabled() { return state.showEarlyLate !== false; },
        noFailEnabled() { return !!state.noFail; },
        speedMod() { const s = +state.speedMod || 1.0; return Math.max(0.5, Math.min(2.0, s)); },
        uiScaleOverride() { const v = state.uiScaleOverride; if (v == null) return null; const n = +v; return isFinite(n) ? Math.max(0.8, Math.min(1.4, n)) : null; },
        performanceModeEnabled() { return !!state.performanceMode; },
        judgmentDebug() { return !!state.judgmentDebug; },
        noOverlapsDuringHoldsEnabled() { return state.noOverlapsDuringHolds !== false; },
        // input dedup getters
        inputDedupEnabled() { return !!state.inputDedupEnabled; },
        inputDedupMs() { return Math.max(0, Math.min(200, +state.inputDedupMs || 25)); },
        // near-hit window getter
        nearHitAutoMissMs() { return Math.max(30, Math.min(400, +state.nearHitAutoMissMs || 180)); },
        // debug visual-only miss getter
        debugVisualOnlyMissEnabled() { return !!state.debugVisualOnlyMiss; },
        // leniency getters
        startGraceBeats() { return Math.max(0, Math.min(8, +state.startGraceBeats || 0)); },
        holdFailGraceMs() { return Math.max(0, Math.min(200, +state.holdFailGraceMs || 60)); },
        // ranking / medals
        rankingMode() { return (state.rankingMode || 'medal'); },
        medalThresholds() {
            const t = state.medalThresholds || {}; 
            return {
                gold: Math.max(1, Math.min(100, +t.gold || 75)),
                silver: Math.max(1, Math.min(100, +t.silver || 60)),
                bronze: Math.max(1, Math.min(100, +t.bronze || 45))
            };
        }
    };
    window.EDMSettings = EDMSettings;
})();