class EDMGameOverScene {
    constructor(stateManager, uiManager, levelManager) {
        this.stateManager = stateManager;
        this.uiManager = uiManager;
        this.levelManager = levelManager;
        this.scoreData = null;
        this.levelIdx = 0;
        this._flowTimeline = [];
        this._resizeHandler = null;
    }
    onEnter(levelIdx, scoreManager) {
        this.levelIdx = levelIdx;
        this.scoreData = {
            score: scoreManager.getScore(),
            maxCombo: scoreManager.getMaxCombo(),
            hits: scoreManager.getHits(),
            accuracy: Math.round(scoreManager.getAccuracy()),
            grade: scoreManager.getGrade()
        };
        this._flowTimeline = (typeof scoreManager.getFlowTimeline === 'function') ? scoreManager.getFlowTimeline() : [];
        const level = this.levelManager.getLevel(levelIdx);
        const html = `
        <div class="menu-wrap" role="dialog" aria-modal="true" aria-label="Results">
          <div class="menu-hero" aria-hidden="true"></div>
          <div class="menu-panel">
            <div class="logo">Results</div>
            <div style="color:#fff;font-size:1.2em;margin-bottom:10px;">
              <b>${level.name}</b> <span style="font-size:0.9em;">(BPM ${level.bpm})</span>
            </div>
            <div style="background:hsla(260,90%,20%,0.8);border-radius:14px;padding:14px 22px 16px 22px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
                <div style="font-size:1.6em;font-weight:bold;">Score: <span style="color:var(--color-accent);">${this.scoreData.score}</span></div>
                <div style="font-size:3em;font-weight:900;color:var(--color-perfect);text-shadow:0 0 12px rgba(255,224,102,0.7);">${this.scoreData.grade}</div>
              </div>
              <div style="margin:6px 0 10px 0;display:flex;gap:20px;flex-wrap:wrap;">
                <div>Accuracy: <b>${this.scoreData.accuracy}%</b></div>
                <div>Max Combo: <b>${this.scoreData.maxCombo}x</b></div>
              </div>
              <div style="font-size:0.95em;margin-bottom: 10px;">
                  <span style="color:var(--color-perfect);margin-right:6px;">PERFECT: ${this.scoreData.hits.PERFECT}</span>
                  <span style="color:var(--color-hit);margin-right:6px;">GREAT: ${this.scoreData.hits.GREAT}</span>
                  <span style="color:var(--color-accent);margin-right:6px;">GOOD: ${this.scoreData.hits.GOOD}</span>
                  <span style="color:var(--color-ui);margin-right:6px;">OK: ${this.scoreData.hits.OK}</span>
                  <span style="color:var(--color-miss);margin-right:6px;">MISS: ${this.scoreData.hits.MISS}</span>
              </div>
              <div style="margin-top:8px;">
                <div style="color:#cbd5e1;font-size:0.95em;margin-bottom:6px;">Flow Timeline</div>
                <canvas id="flow-timeline" style="width:100%;height:110px;display:block;background:rgba(0,0,0,0.15);border-radius:10px;"></canvas>
              </div>
            </div>
            <div class="menu-group">
              <button class="menu-btn" id="retry-btn">Retry Level</button>
              <button class="menu-btn" id="next-btn">Next Level</button>
              <button class="menu-btn" id="menu-btn">Menu</button>
            </div>
          </div>
        </div>`;
        this.uiManager.show(html);
        setTimeout(() => {
            this._setupEvents();
            this._drawFlowTimeline();
            this._resizeHandler = () => this._drawFlowTimeline();
            window.addEventListener('resize', this._resizeHandler);
        }, 10);
    }
    _setupEvents() {
        const retry = document.getElementById('retry-btn');
        const next = document.getElementById('next-btn');
        const menu = document.getElementById('menu-btn');
        if (retry) retry.onclick = () => { this.stateManager.switchState('game', this.levelIdx); };
        if (next) next.onclick = () => {
            let nextIdx = this.levelIdx + 1;
            if (nextIdx > 9) nextIdx = 0;
            this.stateManager.switchState('game', nextIdx);
        };
        if (menu) menu.onclick = () => { this.stateManager.switchState('menu'); };
    }
    _drawFlowTimeline() {
        const el = document.getElementById('flow-timeline');
        if (!el) return;
        // Fit canvas to CSS size and device pixel ratio
        const dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
        const rect = el.getBoundingClientRect();
        const w = Math.max(200, Math.floor(rect.width));
        const h = Math.max(70, Math.floor(rect.height));
        el.width = w * dpr;
        el.height = h * dpr;
        const ctx = el.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        // Axis margins
        const mL = 26, mR = 10, mT = 8, mB = 18;
        const plotW = Math.max(1, w - mL - mR);
        const plotH = Math.max(1, h - mT - mB);

        // Background grid
        ctx.save();
        ctx.translate(mL, mT);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(0, 0, plotW, plotH);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = Math.round((plotH / 4) * i) + 0.5;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(plotW, y); ctx.stroke();
        }

        // No data guard
        const samples = Array.isArray(this._flowTimeline) ? this._flowTimeline : [];
        if (!samples.length) {
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = '12px Arial';
            ctx.textAlign = 'left';
            ctx.fillText('No Flow data', 8, plotH/2);
            ctx.restore();
            return;
        }

        // Time scale
        const t0 = samples[0].t;
        const t1 = samples[samples.length - 1].t;
        const tSpan = Math.max(0.001, t1 - t0);
        const xAt = (t) => (plotW * (t - t0) / tSpan);
        const yAt = (flow) => plotH - (plotH * (Math.max(0, Math.min(100, flow)) / 100));

        // Shade Fever regions
        let inFever = false; let startX = 0;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
        for (let i = 0; i < samples.length; i++) {
            const s = samples[i];
            const x = xAt(s.t);
            if (s.fever && !inFever) { inFever = true; startX = x; }
            if (!s.fever && inFever) { inFever = false; ctx.fillRect(startX, 0, Math.max(1, x - startX), plotH); }
        }
        if (inFever) { ctx.fillRect(startX, 0, Math.max(1, xAt(t1) - startX), plotH); }
        ctx.restore();

        // Flow line
        ctx.strokeStyle = '#69dbff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < samples.length; i++) {
            const s = samples[i];
            const x = xAt(s.t);
            const y = yAt(s.flow);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Ticks/labels
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font = '11px Arial';
        ctx.textAlign = 'right';
        ctx.fillText('100%', -6, yAt(100)+4);
        ctx.fillText('75%', -6, yAt(75)+4);
        ctx.fillText('50%', -6, yAt(50)+4);
        ctx.fillText('25%', -6, yAt(25)+4);
        ctx.textAlign = 'center';
        ctx.fillText('0s', 0, plotH + 14);
        ctx.fillText(`${Math.round(tSpan)}s`, plotW, plotH + 14);

        ctx.restore();
    }
    onExit() {
        this.uiManager.hide();
        if (this._resizeHandler) {
            window.removeEventListener('resize', this._resizeHandler);
            this._resizeHandler = null;
        }
    }
    render() {}
    update() {}
    handleInput() {}
}
window.EDMGameOverScene = EDMGameOverScene;