class EDMPauseScene {
    constructor(stateManager, uiManager, audioManager) {
        this.stateManager = stateManager;
        this.uiManager = uiManager;
        this.audioManager = audioManager;
        this.levelIdx = 0;
        this.spawner = null;
        this.songTime = 0;
        this.scoreManager = null;
    }
    onEnter(levelIdx, spawner, songTime, scoreManager) {
        this.levelIdx = levelIdx;
        this.spawner = spawner;
        this.songTime = songTime;
        this.scoreManager = scoreManager;
        this.audioManager.pause();
        this.uiManager.show(`
            <div class="menu-wrap" role="dialog" aria-modal="true" aria-label="Paused">
                <div class="menu-hero" aria-hidden="true"></div>
                <div class="menu-panel">
                    <div class="logo">Paused</div>
                    <div class="menu-group">
                        <button class="menu-btn" id="resume-btn">Resume</button>
                        <button class="menu-btn" id="restart-btn">Restart</button>
                        <button class="menu-btn" id="menu-btn">Quit to Menu</button>
                    </div>
                </div>
            </div>
        `);
        setTimeout(() => {
            this._setupEvents();
        }, 20);
    }
    _setupEvents() {
        const resume = document.getElementById('resume-btn');
        const restart = document.getElementById('restart-btn');
        const menu = document.getElementById('menu-btn');
        if (resume) resume.onclick = () => {
            this.stateManager.switchState('game', this.levelIdx, this.spawner, this.songTime, this.scoreManager, true);
        };
        if (restart) restart.onclick = () => {
            this.stateManager.switchState('game', this.levelIdx);
        };
        if (menu) menu.onclick = () => {
            this.stateManager.switchState('menu');
        };
    }
    onExit() {
        this.uiManager.hide();
    }
    render() {}
    update() {}
    handleInput(e) {
        if (e.type === 'keydown' && e.code === 'Escape') {
            this.stateManager.switchState('game', this.levelIdx, this.spawner, this.songTime, this.scoreManager, true);
        }
    }
}
window.EDMPauseScene = EDMPauseScene;