class EDMTutorialScene {
    constructor(stateManager, uiManager) {
        this.stateManager = stateManager;
        this.uiManager = uiManager;
    }
    onEnter() {
        const html = `
        <div class="tutorial-panel">
            <h2>How to Play</h2>
            <p>EDM Rhythm is a music game. Match your arrow key presses to falling arrows in time with the music!</p>
            <ul style="text-align:left;max-width:370px;margin:18px auto 18px auto;">
                <li>Press <b>Up, Down, Left, Right</b> to hit notes as they reach the targets.</li>
                <li>The closer your timing, the higher your score!</li>
                <li>Don't miss too many notes or your combo will reset.</li>
                <li>Each level is a different EDM track with its own BPM and pattern.</li>
                <li>Try to get the highest score and max combo on every track!</li>
            </ul>
            <button class="tutorial-btn" id="tutorial-back-btn">Back to Menu</button>
        </div>
        `;
        this.uiManager.show(html);
        setTimeout(() => {
            document.getElementById('tutorial-back-btn').onclick = () => {
                this.stateManager.switchState('menu');
            };
        }, 10);
    }
    onExit() {
        this.uiManager.hide();
    }
    render() {}
    update() {}
    handleInput() {}
}
window.EDMTutorialScene = EDMTutorialScene;