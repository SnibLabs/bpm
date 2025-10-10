class EDMNoteEntity {
    constructor(dir, time_sec, yStart, yEnd, type = 'tap', duration_sec = 0) {
        this.dir = dir;
        this.type = type; // 'tap' | 'hold'
        this.time_sec = time_sec; // head time
        this.duration_sec = Math.max(0, duration_sec || 0);
        this.end_sec = this.time_sec + this.duration_sec; // tail time for hold

        // states
        this.hit = false;      // head hit
        this.judged = false;   // fully resolved (tap done or hold completed/failed)
        this.holdActive = false;  // player has activated hold (hit the head)
        this.holdingNow = false;  // currently holding this frame (for visuals)
        this.holdComplete = false;
        this.holdFailed = false;
        this.holdStartSec = null;      // when hold started (judgment time)
        this.lastHoldTickSec = null;    // last tick scoring timestamp
        this.holdFailSec = null;        // when early release happened

        // geometry
        this.yStart = yStart;
        this.yEnd = yEnd;
        this.x = 0; // Set by spawner based on lane
        this.radius = 28;
    }
    getY(currentSongTime, fallTime) {
        // Guard fallTime to avoid division by zero; clamp to small epsilon
        const ft = (Number.isFinite(fallTime) && fallTime > 0) ? fallTime : 1e-4;
        // Note travels from yStart to yEnd over (fallTime) seconds, arriving at yEnd at this.time_sec
        const t = (this.time_sec - currentSongTime) / ft;
        return window.EDMUtils.lerp(this.yEnd, this.yStart, window.EDMUtils.clamp(t, 0, 1));
    }
    getTailY(currentSongTime, fallTime) {
        if (this.type !== 'hold') return this.getY(currentSongTime, fallTime);
        const ft = (Number.isFinite(fallTime) && fallTime > 0) ? fallTime : 1e-4;
        const t = (this.end_sec - currentSongTime) / ft;
        return window.EDMUtils.lerp(this.yEnd, this.yStart, window.EDMUtils.clamp(t, 0, 1));
    }
}
window.EDMNoteEntity = EDMNoteEntity;