window.addEventListener('DOMContentLoaded', () => {
    // Canvas and layout
    const canvas = document.getElementById('game-canvas');
    const overlayDiv = document.getElementById('ui-overlay');

    // Modules
    const stateManager = new window.EDMStateManager();
    const uiManager = new window.EDMUIManager(overlayDiv);
    const audioManager = new window.EDMAudioManager();
    const levelManager = new window.EDMLevelManager();
    const scoreManager = new window.EDMScoreManager();
    const inputHandler = new window.EDMInputHandler();
    const hud = new window.EDMHUD();

    // Enable touch press-and-hold for mobile
    try { inputHandler.enableTouch(canvas); } catch(_) {}

    // Dynamic quality manager (used for DPR scaling and render cadence)
    const qualityManager = new window.EDMQualityManager();

    // SMOOTH DPR TRANSITIONS: Prevent mid-game disruptions
    let _lastResizeAt = 0;
    let _lastAppliedScale = qualityManager.getDprScale();
    const _minResizeIntervalMs = 2000; // Increased from 1s to 2s for stability
    const _minRelDeltaToResize = 0.08; // Increased from 5% to 8% to reduce sensitivity
    let _gameplayActive = false; // Track if we're in active gameplay

    function applyDprResizeIfAllowed(force = false) {
        const now = performance.now();
        const baseDpr = window.devicePixelRatio || 1;
        const qScale = qualityManager ? (qualityManager.getDprScale() || 1) : 1;
        const relDelta = Math.abs(qScale - _lastAppliedScale) / (_lastAppliedScale || 1);
        
        // BLOCK DPR CHANGES DURING ACTIVE GAMEPLAY unless forced
        if (_gameplayActive && !force) {
            return false;
        }
        
        const canResize = force || ((now - _lastResizeAt) >= _minResizeIntervalMs && relDelta >= _minRelDeltaToResize);
        if (!canResize) return false;

        const dpr = Math.min(baseDpr * qScale, 2.5);
        const displayW = Math.floor(window.innerWidth);
        const displayH = Math.floor(window.innerHeight);
        const targetW = Math.max(1, Math.floor(displayW * dpr));
        const targetH = Math.max(1, Math.floor(displayH * dpr));
        
        if (canvas.width !== targetW || canvas.height !== targetH) {
            console.log('[DPR] Resizing canvas:', canvas.width, 'x', canvas.height, '->', targetW, 'x', targetH, 'DPR:', dpr.toFixed(2));
            canvas.width = targetW;
            canvas.height = targetH;
        }
        _lastResizeAt = now;
        _lastAppliedScale = qScale;
        return true;
    }

    // Handle viewport -> canvas sizing (with quality-tier-aware DPR for sharpness/perf)
    function resizeCanvasToViewport(force = false) {
        return applyDprResizeIfAllowed(force);
    }

    // Compute stage geometry based on current canvas size and safe areas
    function computeStageGeometry() {
        const W = canvas.width;
        const H = canvas.height;

        // Read CSS safe-area and HUD padding, convert to device pixels
        const rootStyle = window.getComputedStyle(document.documentElement);
        const safeTop = parseFloat(rootStyle.getPropertyValue('--safe-top')) || 0;
        const safeBottom = parseFloat(rootStyle.getPropertyValue('--safe-bottom')) || 0;
        const hudPad = parseFloat(rootStyle.getPropertyValue('--hud-pad')) || 0;
        const baseDpr = window.devicePixelRatio || 1;
        const qScale = qualityManager ? (qualityManager.getDprScale() || 1) : 1;
        const dpr = Math.min(baseDpr * qScale, 2.5);
        const extraTopPx = Math.round((safeTop + hudPad) * dpr);
        const extraBottomPx = Math.round((safeBottom + Math.max(0, hudPad - 6)) * dpr);

        const yMargin = Math.round(H * 0.10);
        const yStart = yMargin + extraTopPx;
        const yEnd = H - yMargin - extraBottomPx;

        const noteLaneX = {
            left: W * 0.25,
            down: W * 0.4,
            up: W * 0.6,
            right: W * 0.75
        };
        return { noteLaneX, yStart, yEnd };
    }

    // Initial size + renderer
    resizeCanvasToViewport(true);
    let geom = computeStageGeometry();
    const renderer = new window.EDMRenderer(canvas, geom.noteLaneX, geom.yStart, geom.yEnd);

    // Scenes
    const menuScene = new window.EDMMenuScene(stateManager, uiManager);
    const levelSelectScene = new window.EDMLevelSelectScene(stateManager, uiManager, levelManager);
    const tutorialScene = new window.EDMTutorialScene(stateManager, uiManager);
    const preloadScene = new window.EDMPreloadScene(stateManager, uiManager, audioManager, levelManager, renderer);
    const gameScene = new window.EDMGameScene(stateManager, uiManager, audioManager, levelManager, renderer, inputHandler, scoreManager, hud);
    const pauseScene = new window.EDMPauseScene(stateManager, uiManager, audioManager);
    const gameOverScene = new window.EDMGameOverScene(stateManager, uiManager, levelManager);
    const calibrationScene = (typeof window.EDMLatencyCalibrationScene === 'function')
        ? new window.EDMLatencyCalibrationScene(stateManager, uiManager)
        : null;
    const optionsScene = new window.EDMOptionsScene(stateManager, uiManager);

    // Register states
    stateManager.registerState('menu', menuScene);
    stateManager.registerState('levelselect', levelSelectScene);
    stateManager.registerState('tutorial', tutorialScene);
    stateManager.registerState('preload', preloadScene);
    stateManager.registerState('game', gameScene);
    stateManager.registerState('pause', pauseScene);
    stateManager.registerState('gameover', gameOverScene);
    stateManager.registerState('options', optionsScene);
    if (calibrationScene) stateManager.registerState('calibration', calibrationScene);

    // TRACK GAMEPLAY STATE for DPR management
    const originalSwitchState = stateManager.switchState.bind(stateManager);
    stateManager.switchState = function(name, ...args) {
        const wasGameplay = _gameplayActive;
        _gameplayActive = (name === 'game');
        
        if (wasGameplay && !_gameplayActive) {
            console.log('[DPR] Exiting gameplay - DPR changes now allowed');
        } else if (!wasGameplay && _gameplayActive) {
            console.log('[DPR] Entering gameplay - DPR changes blocked');
        }
        
        return originalSwitchState(name, ...args);
    };

    // Keyboard controls for state (pause, menu etc)
    window.addEventListener('keydown', (e) => { stateManager.handleInput(e); });
    window.addEventListener('keyup', (e) => { stateManager.handleInput(e); });

    // For modules to access main context
    window.main = {
        noteLaneX: geom.noteLaneX,
        yStart: geom.yStart,
        yEnd: geom.yEnd,
        qualityManager,
        audioManager, // expose for UI SFX
        onQualityTierChanged(settings, tier) {
            // SMOOTH TRANSITIONS: Only allow DPR changes when not in gameplay
            const forced = !_gameplayActive && applyDprResizeIfAllowed(tier !== undefined);
            
            if (forced) {
                console.log('[DPR] Quality tier changed to', tier, '- applying geometry updates');
                // Refresh UI vars in case font/safe changed
                if (window.EDMUIScale && typeof window.EDMUIScale.refresh === 'function') {
                    try { window.EDMUIScale.refresh(); } catch(_) {}
                }
                geom = computeStageGeometry();
                renderer.setGeometry(geom.noteLaneX, geom.yStart, geom.yEnd);
                window.main.noteLaneX = geom.noteLaneX;
                window.main.yStart = geom.yStart;
                window.main.yEnd = geom.yEnd;
                
                // If actively in-game, update spawner geometry so notes line up
                if (stateManager.currentState === 'game') {
                    const scene = stateManager.states['game'];
                    if (scene && scene.spawner && typeof scene.spawner.setGeometry === 'function') {
                        scene.spawner.setGeometry(geom.noteLaneX, geom.yStart, geom.yEnd);
                    }
                    // Refresh particle sprite caches on geometry/DPR change
                    if (scene && scene.particles && typeof scene.particles.onGeometryChange === 'function') {
                        try { scene.particles.onGeometryChange(); } catch(_) {}
                    }
                }
            } else if (_gameplayActive) {
                console.log('[DPR] Quality tier change blocked during gameplay');
            }
        }
    };

    // Respond to window resizing by updating canvas res + geometry
    function handleResize() {
        const wasForced = resizeCanvasToViewport(true); // user resize: apply immediately
        
        if (wasForced || !_gameplayActive) {
            // Refresh UI vars in case font/safe changed
            if (window.EDMUIScale && typeof window.EDMUIScale.refresh === 'function') {
                try { window.EDMUIScale.refresh(); } catch(_) {}
            }
            geom = computeStageGeometry();
            renderer.setGeometry(geom.noteLaneX, geom.yStart, geom.yEnd);
            window.main.noteLaneX = geom.noteLaneX;
            window.main.yStart = geom.yStart;
            window.main.yEnd = geom.yEnd;
            
            // If actively in-game, update spawner geometry so notes line up
            if (stateManager.currentState === 'game') {
                const scene = stateManager.states['game'];
                if (scene && scene.spawner && typeof scene.spawner.setGeometry === 'function') {
                    scene.spawner.setGeometry(geom.noteLaneX, geom.yStart, geom.yEnd);
                }
                // NEW: proactively refresh particle sprites on resize/DPR changes
                if (scene && scene.particles && typeof scene.particles.onGeometryChange === 'function') {
                    try { scene.particles.onGeometryChange(); } catch(_) {}
                }
            }
        }
    }
    window.addEventListener('resize', handleResize);

    // Start at menu
    stateManager.switchState('menu');

    // Plug in dynamic quality manager to stabilize performance
    const gameLoop = new window.EDMGameLoop(stateManager, renderer, canvas, qualityManager);
    gameLoop.start();
});
