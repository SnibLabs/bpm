class EDMPreloadScene {
  constructor(stateManager, uiManager, audioManager, levelManager, renderer) {
    this.stateManager = stateManager;
    this.uiManager = uiManager;
    this.audioManager = audioManager;
    this.levelManager = levelManager;
    this.renderer = renderer;
    this._abort = false;
    this._progress = 0;
  }
  onEnter(levelIdx = 0) {
    this._abort = false;
    const lvl = this.levelManager.getLevel(levelIdx);
    const html = `
      <div class="menu-wrap">
        <div class="menu-panel" role="dialog" aria-label="Loading">
          <div class="logo">Loading</div>
          <div style="margin:16px 0 10px;">${lvl ? lvl.name : 'Selected Track'}</div>
          <div class="progress" style="width:100%;height:10px;background:rgba(255,255,255,0.12);border-radius:6px;overflow:hidden;">
            <div id="pl-bar" style="height:100%;width:0%;background:linear-gradient(90deg, hsl(280,100%,70%), hsl(328,100%,72%));box-shadow:0 0 16px hsla(300,100%,70%,0.45) inset;"></div>
          </div>
          <div id="pl-txt" style="margin-top:10px;opacity:0.9;">Preparing...</div>
          <div class="menu-group" style="margin-top:16px;">
            <button id="pl-cancel" class="menu-btn">Cancel</button>
          </div>
        </div>
      </div>`;
    this.uiManager.show(html);
    const cancelBtn = document.getElementById('pl-cancel');
    if (cancelBtn) cancelBtn.onclick = () => { this._abort = true; this.stateManager.switchState('levelselect'); };

    this._runPipeline(levelIdx).catch(() => {
      if (!this._abort) {
        this.uiManager.show('<div class="menu-wrap"><div class="menu-panel"><div class="logo">Load Error</div><p>Could not prepare this track. Please try again.</p><button id="pl-back" class="menu-btn">Back</button></div></div>');
        const b = document.getElementById('pl-back');
        if (b) b.onclick = () => this.stateManager.switchState('levelselect');
      }
    });
  }
  onExit() { this.uiManager.hide(); }
  update() {}
  render() {}

  async _runPipeline(levelIdx) {
    const setProgress = (p, label) => {
      this._progress = Math.max(0, Math.min(1, p));
      const bar = document.getElementById('pl-bar');
      const txt = document.getElementById('pl-txt');
      if (bar) bar.style.width = `${Math.round(this._progress * 100)}%`;
      if (txt && label) txt.textContent = label;
    };
    const checkAbort = () => { if (this._abort) throw new Error('aborted'); };

    // 0) Ensure audio context ready (cheap)
    setProgress(0.05, 'Warming up audio...');
    try { await this.audioManager.ensureUnlocked(); } catch(_) {}
    checkAbort();

    // 1) Fetch + decode audio
    setProgress(0.15, 'Loading song...');
    await new Promise((resolve, reject) => {
      try {
        const lvl = this.levelManager.getLevel(levelIdx);
        this.audioManager.loadSong(lvl.songUrl, (err) => {
          if (this._abort) return reject(new Error('aborted'));
          if (err) {
            if (!(this.audioManager && this.audioManager.isUsingElement && this.audioManager.isUsingElement())) {
              return reject(new Error('load-failed'));
            }
          }
          resolve();
        });
      } catch (e) { reject(e); }
    });
    checkAbort();
    setProgress(0.48, 'Song ready');

    // 2) Generate chart
    const hasBuffer = !!this.audioManager.currentAudioBuffer;
    const lvl = this.levelManager.getLevel(levelIdx);
    setProgress(0.52, 'Analyzing chart...');
    let chart = [];
    if (hasBuffer) {
      chart = await this.levelManager.generateChartForLevel(levelIdx, this.audioManager.currentAudioBuffer);
    } else {
      let dur = this.audioManager.getDuration();
      let tries = 0;
      while ((!dur || !isFinite(dur) || dur <= 0) && tries < 80 && !this._abort) { await new Promise(r => setTimeout(r, 50)); dur = this.audioManager.getDuration(); tries++; }
      const bpm = (lvl && lvl.bpm) ? lvl.bpm : 120;
      const period = 60 / bpm;
      const beats = [];
      for (let t = 0; t < (dur || 180); t += period) beats.push(t);
      chart = this.levelManager._generateChartFromBeats(beats, levelIdx);
    }
    lvl.chart = chart;
    checkAbort();
    setProgress(0.68, 'Building notes...');

    // 3) Warm renderer caches
    try { if (this.renderer && typeof this.renderer.setGeometry === 'function') this.renderer.setGeometry(window.main.noteLaneX, window.main.yStart, window.main.yEnd); } catch(_) {}
    checkAbort();

    // 4) Preload and decode images into ImageBitmaps (BG/DJ frames and judgement banners)
    setProgress(0.74, 'Optimizing images...');
    try {
      const bitmaps = await this._loadImageBitmaps();
      if (bitmaps) {
        const { bg, dj, judgements } = bitmaps;
        if (bg && bg.length && this.renderer && typeof this.renderer.setBGImageBitmaps === 'function') this.renderer.setBGImageBitmaps(bg);
        if (dj && dj.length && this.renderer && typeof this.renderer.setDJImageBitmaps === 'function') this.renderer.setDJImageBitmaps(dj);
        if (judgements && this.renderer && typeof this.renderer.setJudgementBitmaps === 'function') this.renderer.setJudgementBitmaps(judgements);
      }
    } catch(_) {}
    checkAbort();
    setProgress(0.92, 'Finalizing...');

    // 5) Transition into gameplay
    setProgress(1.0, 'Ready!');
    this.stateManager.switchState('game', levelIdx, { preloaded: true });
  }

  async _loadImageBitmaps() {
    const makeReq = async (url) => {
      const resp = await fetch(url, { mode: 'cors' });
      if (!resp.ok) throw new Error('fetch-failed');
      const blob = await resp.blob();
      const bmp = await window.createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'default' });
      return bmp;
    };
    const checkAbort = () => { if (this._abort) throw new Error('aborted'); };
    const bgUrls = (this.renderer && this.renderer._bg && this.renderer._bg.bgFrameUrls) ? this.renderer._bg.bgFrameUrls : [];
    const djUrls = (this.renderer && this.renderer._bg && this.renderer._bg.djFrameUrls) ? this.renderer._bg.djFrameUrls : [];
    const judUrls = [];
    try {
      if (this.renderer && this.renderer._fx) {
        judUrls.push(['PERFECT', this.renderer._fx.perfectImageUrl]);
        judUrls.push(['GREAT', this.renderer._fx.greatImageUrl]);
        judUrls.push(['GOOD', this.renderer._fx.goodImageUrl]);
        judUrls.push(['OK', this.renderer._fx.okImageUrl]);
        judUrls.push(['MISS', this.renderer._fx.missImageUrl]);
      }
    } catch(_) {}

    const total = bgUrls.length + djUrls.length + judUrls.length;
    if (total === 0) return null;
    const out = { bg: [], dj: [], judgements: {} };
    let done = 0;
    const update = () => {
      done++;
      const frac = Math.min(0.92, 0.74 + (done / Math.max(1,total)) * 0.16);
      const label = `Optimizing images ${done}/${total}...`;
      const bar = document.getElementById('pl-bar');
      const txt = document.getElementById('pl-txt');
      if (bar) bar.style.width = `${Math.round(frac * 100)}%`;
      if (txt) txt.textContent = label;
    };

    for (const u of bgUrls) { try { checkAbort(); const bmp = await makeReq(u); out.bg.push(bmp); update(); } catch(_) { update(); } }
    for (const u of djUrls) { try { checkAbort(); const bmp = await makeReq(u); out.dj.push(bmp); update(); } catch(_) { update(); } }
    for (const [key, u] of judUrls) { try { checkAbort(); const bmp = await makeReq(u); out.judgements[key] = bmp; update(); } catch(_) { update(); } }

    return out;
  }
}
window.EDMPreloadScene = EDMPreloadScene;
