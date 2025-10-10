class EDMInputHandler {
    constructor() {
        this.activeKeys = {};
        this.directionMap = {
            'ArrowUp': 'up',
            'ArrowDown': 'down',
            'ArrowLeft': 'left',
            'ArrowRight': 'right'
        };
        this.subscribers = [];

        // Pointer bookkeeping
        this._pointerEnabled = false;
        this._pointerCanvas = null;
        this._pointerIdToDir = new Map(); // pointerId -> dir
        this._dirPointerCounts = { up: 0, down: 0, left: 0, right: 0 }; // how many pointers are holding each lane

        // Debug counters
        this._emitSeq = 0;
        this._lastEmitByDir = { up: 0, down: 0, left: 0, right: 0 };

        this._setupListeners();

        // Global input debug surface
        window.EDMInputDebug = {
            listSubscribers: () => {
                try { console.log('[INPUT_DEBUG] Subscribers:', this.subscribers.map(s => (s && s.constructor && s.constructor.name) || typeof s)); } catch(_) { console.log('[INPUT_DEBUG] Subscribers count:', this.subscribers.length); }
            }
        };
    }

    _setupListeners() {
        // Keyboard
        window.addEventListener('keydown', (e) => {
            if (this.directionMap[e.code] && !this.activeKeys[e.code]) {
                this.activeKeys[e.code] = true;
                this._emitInput(this.directionMap[e.code]);
            }
        });
        window.addEventListener('keyup', (e) => {
            if (this.directionMap[e.code]) {
                this.activeKeys[e.code] = false;
                this._emitRelease(this.directionMap[e.code]);
            }
        });
    }

    // Public: enable pointer-based input on a given canvas (press-and-hold per lane)
    enableTouch(canvas) {
        if (!canvas || this._pointerEnabled) return;
        this._pointerEnabled = true;
        this._pointerCanvas = canvas;

        const getDirFromClientX = (clientX) => {
            const rect = canvas.getBoundingClientRect();
            const nx = (clientX - rect.left) / Math.max(1, rect.width); // 0..1
            const centers = [
                { dir: 'left',  f: 0.25 },
                { dir: 'down',  f: 0.40 },
                { dir: 'up',    f: 0.60 },
                { dir: 'right', f: 0.75 }
            ];
            const b1 = (centers[0].f + centers[1].f) * 0.5; // ~0.325
            const b2 = (centers[1].f + centers[2].f) * 0.5; // 0.5
            const b3 = (centers[2].f + centers[3].f) * 0.5; // ~0.675
            if (nx < b1) return 'left';
            if (nx < b2) return 'down';
            if (nx < b3) return 'up';
            return 'right';
        };

        const onPointerDown = (e) => {
            if (!this._pointerEnabled) return;
            const dir = getDirFromClientX(e.clientX);
            this._pointerIdToDir.set(e.pointerId, dir);
            const prev = this._dirPointerCounts[dir] || 0;
            this._dirPointerCounts[dir] = prev + 1;
            if (prev === 0) this._emitInput(dir);
        };
        const onPointerUpOrCancel = (e) => {
            if (!this._pointerEnabled) return;
            const dir = this._pointerIdToDir.get(e.pointerId);
            if (!dir) return;
            this._pointerIdToDir.delete(e.pointerId);
            const prev = this._dirPointerCounts[dir] || 0;
            const next = Math.max(0, prev - 1);
            this._dirPointerCounts[dir] = next;
            if (next === 0) this._emitRelease(dir);
        };
        const onPointerLeave = (e) => { onPointerUpOrCancel(e); };

        canvas.addEventListener('pointerdown', onPointerDown, { passive: true });
        canvas.addEventListener('pointerup', onPointerUpOrCancel, { passive: true });
        canvas.addEventListener('pointercancel', onPointerUpOrCancel, { passive: true });
        canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });
    }

    _emitInput(dir) {
        const id = ++this._emitSeq;
        const t = (performance.now() || 0) / 1000;
        const last = this._lastEmitByDir[dir] || 0;
        const dt = t - last;

        // Optional deduplication safety net
        try {
            const enabled = window.EDMSettings && typeof window.EDMSettings.inputDedupEnabled === 'function' ? window.EDMSettings.inputDedupEnabled() : false;
            const windowMs = window.EDMSettings && typeof window.EDMSettings.inputDedupMs === 'function' ? window.EDMSettings.inputDedupMs() : 25;
            const windowSec = Math.max(0, (windowMs||0)) / 1000;
            if (enabled && dt >= 0 && dt < windowSec) {
                console.warn(`[INPUT_DEDUP] Suppressed ${dir} repeat dt=${(dt*1000).toFixed(1)}ms (< ${windowMs}ms)`);
                return;
            }
        } catch(_) {}

        this._lastEmitByDir[dir] = t;
        console.log(`[INPUT_EMIT] #${id} ${dir} at t:${t.toFixed(3)} dtSinceLast:${dt.toFixed(3)}s`);
        for (const sub of this.subscribers) {
            if (typeof sub.onArrowInput === 'function') sub.onArrowInput(dir, { id, t });
        }
    }

    _emitRelease(dir) {
        for (const sub of this.subscribers) {
            if (typeof sub.onArrowRelease === 'function') sub.onArrowRelease(dir);
        }
    }

    subscribe(obj) {
        if (!obj) return;
        if (this.subscribers.indexOf(obj) !== -1) {
            console.warn('[INPUT_DEBUG] Duplicate subscribe prevented for', (obj && obj.constructor && obj.constructor.name) || obj);
            return;
        }
        this.subscribers.push(obj);
        console.log('[INPUT_DEBUG] Subscriber added. Count =', this.subscribers.length);
    }
    unsubscribe(obj) {
        const i = this.subscribers.indexOf(obj);
        if (i !== -1) {
            this.subscribers.splice(i, 1);
            console.log('[INPUT_DEBUG] Subscriber removed. Count =', this.subscribers.length);
        }
    }
}
window.EDMInputHandler = EDMInputHandler;