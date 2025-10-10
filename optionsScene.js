class EDMOptionsScene {
    constructor(stateManager, uiManager) {
        this.stateManager = stateManager;
        this.uiManager = uiManager;
        this._keyHandler = this._onKeyDown.bind(this);
    }

    onEnter() {
        const S = (window.EDMSettings && typeof window.EDMSettings.get === 'function') ? window.EDMSettings.get() : {};
        const currentFlash = (window.EDMSettings && window.EDMSettings.flashIntensity && window.EDMSettings.flashIntensity()) || 'high';
        const shakeEnabled = (S.cameraShakeEnabled !== false);
        const fxVol = Math.round(((S.fxVolume!=null?S.fxVolume:0.8) * 100));
        const stingVol = Math.round(((S.stingerVolume!=null?S.stingerVolume:0.8) * 100));
        const hapticsMode = (S.hapticsMode || 'off');
        const flashCooldown = (S.flashCooldownMs != null ? S.flashCooldownMs : 80);
        const showEL = (S.showEarlyLate !== false);
        const noFail = !!S.noFail;
        const speedMod = S.speedMod != null ? S.speedMod : 1.0;
        const perfMode = !!S.performanceMode;
        const noOverlapHolds = (S.noOverlapsDuringHolds !== false);
        const uiScaleAuto = (S.uiScaleOverride == null);
        const uiScaleVal = (S.uiScaleOverride == null) ? 1.0 : Math.max(0.8, Math.min(1.4, +S.uiScaleOverride || 1.0));
        const uiScalePct = Math.round(uiScaleVal * 100);
        const html = `
            <div class="menu-wrap" role="dialog" aria-modal="true" aria-label="Accessibility and Options">
                <div class="menu-hero" aria-hidden="true"></div>
                <div class="menu-panel">
                    <div class="logo" aria-label="Options">Options</div>

                    <div class="menu-group" role="group" aria-label="Interface">
                        <div class="menu-section">
                            <div class="menu-section-title">UI Scale</div>
                            <label class="menu-toggle" style="margin-bottom:6px;">
                                <input type="checkbox" id="opt-uiScaleAuto" ${uiScaleAuto? 'checked' : ''}> Auto scale (recommended)
                            </label>
                            <div class="menu-row">
                                <input type="range" id="opt-uiScale" min="80" max="140" step="2" value="${uiScalePct}" aria-label="UI Scale percent" ${uiScaleAuto?'disabled':''}/>
                                <span id="opt-uiScale-val" aria-hidden="true">${uiScalePct}%</span>
                            </div>
                            <div class="menu-hint">Override automatic UI size for readability (80%–140%).</div>
                        </div>
                    </div>

                    <div class="menu-group" role="group" aria-label="Accessibility">
                        <div class="menu-section">
                            <div class="menu-section-title">Flash intensity</div>
                            <div class="menu-row" role="radiogroup" aria-label="Flash intensity">
                                <label class="menu-radio"><input type="radio" name="flashIntensity" value="off" ${currentFlash==='off'?'checked':''}> Off</label>
                                <label class="menu-radio"><input type="radio" name="flashIntensity" value="low" ${currentFlash==='low'?'checked':''}> Low</label>
                                <label class="menu-radio"><input type="radio" name="flashIntensity" value="high" ${currentFlash==='high'?'checked':''}> High</label>
                            </div>
                            <div class="menu-hint">Controls central flash brightness and bloom. Off disables it.</div>
                        </div>
                        <div class="menu-section">
                            <div class="menu-section-title">Camera shake</div>
                            <label class="menu-toggle">
                                <input type="checkbox" id="opt-shake" ${shakeEnabled? 'checked' : ''}> Disable camera shake
                            </label>
                            <div class="menu-hint">Helps players sensitive to motion.</div>
                        </div>
                        <div class="menu-section">
                            <div class="menu-section-title">Flash cooldown</div>
                            <div class="menu-row">
                                <input type="range" id="opt-flashCooldown" min="60" max="100" step="5" value="${flashCooldown}" aria-label="Flash cooldown in milliseconds" />
                                <span id="opt-flashCooldown-val" aria-hidden="true">${flashCooldown} ms</span>
                            </div>
                            <div class="menu-hint">Minimum delay between flashes (60–100ms). Higher reduces flicker on dense notes.</div>
                        </div>
                        <div class="menu-section">
                            <div class="menu-section-title">Haptics (mobile)</div>
                            <div class="menu-row">
                                <label class="menu-select">Mode
                                    <select id="opt-haptics" aria-label="Haptics mode">
                                        <option value="off" ${hapticsMode==='off'?'selected':''}>Off</option>
                                        <option value="miss" ${hapticsMode==='miss'?'selected':''}>Miss only</option>
                                        <option value="all" ${hapticsMode==='all'?'selected':''}>All judgments</option>
                                    </select>
                                </label>
                            </div>
                            <div class="menu-hint">Uses device vibration if available.</div>
                        </div>
                    </div>

                    <div class="menu-group" role="group" aria-label="Gameplay">
                        <div class="menu-section">
                            <div class="menu-section-title">Early/Late hint</div>
                            <label class="menu-toggle">
                                <input type="checkbox" id="opt-showEL" ${showEL ? 'checked' : ''}> Show EARLY/LATE text under judgments
                            </label>
                            <div class="menu-hint">Helps tighten timing without extra sound.</div>
                        </div>
                        <div class="menu-section">
                            <div class="menu-section-title">No-Fail</div>
                            <label class="menu-toggle">
                                <input type="checkbox" id="opt-noFail" ${noFail ? 'checked' : ''}> Don't break combo on MISS
                            </label>
                            <div class="menu-hint">Keeps runs going for practice.</div>
                        </div>
                        <div class="menu-section">
                            <div class="menu-section-title">Speed Mod</div>
                            <div class="menu-row">
                                <label class="menu-select">Scroll speed
                                    <select id="opt-speedMod" aria-label="Scroll speed modifier">
                                        <option value="1.0" ${(+speedMod===1.0)?'selected':''}>1.0x (default)</option>
                                        <option value="1.1" ${(+speedMod===1.1)?'selected':''}>1.1x (faster)</option>
                                    </select>
                                </label>
                            </div>
                            <div class="menu-hint">Speeds up note travel without changing the music.</div>
                        </div>
                        <div class="menu-section">
                            <div class="menu-section-title">Overlap safety</div>
                            <label class="menu-toggle">
                                <input type="checkbox" id="opt-noOverlapHolds" ${noOverlapHolds ? 'checked' : ''}> No overlaps during holds (recommended)
                            </label>
                            <div class="menu-hint">Prevents impossible same-lane taps while a hold is active.</div>
                        </div>
                        <div class="menu-section">
                            <div class="menu-section-title">Performance mode</div>
                            <label class="menu-toggle">
                                <input type="checkbox" id="opt-perfMode" ${perfMode ? 'checked' : ''}> Prefer smoother frames on mobile; trims glow and particles under load
                            </label>
                            <div class="menu-hint">When enabled, may force Medium tier on mobile and reduce heavy effects if FPS dips.</div>
                        </div>
                    </div>

                    <div class="menu-group" role="group" aria-label="Audio">
                        <div class="menu-section">
                            <div class="menu-section-title">FX volume</div>
                            <div class="menu-row">
                                <input type="range" id="opt-fxVol" min="0" max="100" step="1" value="${fxVol}" aria-label="FX volume percent" />
                                <span id="opt-fxVol-val" aria-hidden="true">${fxVol}%</span>
                            </div>
                            <div class="menu-hint">Controls overall sound effects loudness (stingers, future SFX).</div>
                        </div>
                        <div class="menu-section">
                            <div class="menu-section-title">Stinger volume</div>
                            <div class="menu-row">
                                <input type="range" id="opt-stingVol" min="0" max="100" step="1" value="${stingVol}" aria-label="Judgment stinger volume percent" />
                                <span id="opt-stingVol-val" aria-hidden="true">${stingVol}%</span>
                            </div>
                            <div class="menu-hint">Fine-tune the loudness of hit/miss stingers.</div>
                        </div>
                    </div>

                    <div class="menu-group" role="group" aria-label="Actions">
                        <button class="menu-btn" id="opt-save" aria-label="Save and Back">Save</button>
                        <button class="menu-btn" id="opt-back" aria-label="Back">Back</button>
                    </div>
                    <div class="menu-hint" aria-hidden="true">Enter to save • Esc to go back</div>
                </div>
            </div>`;
        this.uiManager.show(html);
        setTimeout(() => {
            const saveBtn = document.getElementById('opt-save');
            const backBtn = document.getElementById('opt-back');
            const fx = document.getElementById('opt-fxVol');
            const fxv = document.getElementById('opt-fxVol-val');
            const sv = document.getElementById('opt-stingVol');
            const svv = document.getElementById('opt-stingVol-val');
            const fc = document.getElementById('opt-flashCooldown');
            const fcv = document.getElementById('opt-flashCooldown-val');
            const uiToggle = document.getElementById('opt-uiScaleAuto');
            const uiRange = document.getElementById('opt-uiScale');
            const uiVal = document.getElementById('opt-uiScale-val');
            if (fx && fxv) fx.oninput = () => { fxv.textContent = `${fx.value}%`; };
            if (sv && svv) sv.oninput = () => { svv.textContent = `${sv.value}%`; };
            if (fc && fcv) fc.oninput = () => { fcv.textContent = `${fc.value} ms`; };
            if (uiRange && uiVal) uiRange.oninput = () => { uiVal.textContent = `${uiRange.value}%`; };
            if (uiToggle && uiRange) uiToggle.onchange = () => { uiRange.disabled = !!uiToggle.checked; };
            if (saveBtn) saveBtn.onclick = () => this._saveAndBack();
            if (backBtn) backBtn.onclick = () => this._back();
            window.addEventListener('keydown', this._keyHandler);
            if (saveBtn) saveBtn.focus({ preventScroll: true });
        }, 0);
    }

    _saveAndBack() {
        const radios = document.querySelectorAll('input[name="flashIntensity"]');
        let val = 'high';
        radios.forEach(r => { if (r.checked) val = r.value; });
        const shakeDisabled = document.getElementById('opt-shake');
        const fx = document.getElementById('opt-fxVol');
        const sv = document.getElementById('opt-stingVol');
        const hm = document.getElementById('opt-haptics');
        const fc = document.getElementById('opt-flashCooldown');
        const showEL = document.getElementById('opt-showEL');
        const noFail = document.getElementById('opt-noFail');
        const speedMod = document.getElementById('opt-speedMod');
        const perfMode = document.getElementById('opt-perfMode');
        const uiToggle = document.getElementById('opt-uiScaleAuto');
        const uiRange = document.getElementById('opt-uiScale');
        const noOverlapHolds = document.getElementById('opt-noOverlapHolds');
        const uiAuto = !!(uiToggle && uiToggle.checked);
        const uiOverride = uiAuto ? null : Math.max(0.8, Math.min(1.4, (parseInt(uiRange && uiRange.value, 10) || 100) / 100));
        const settingsUpdate = {
            flashIntensity: (val||'high').toLowerCase(),
            cameraShakeEnabled: !(shakeDisabled && shakeDisabled.checked),
            fxVolume: fx ? Math.max(0, Math.min(1, (parseInt(fx.value,10)||0)/100)) : undefined,
            stingerVolume: sv ? Math.max(0, Math.min(1, (parseInt(sv.value,10)||0)/100)) : undefined,
            hapticsMode: hm ? hm.value : undefined,
            flashCooldownMs: fc ? Math.max(60, Math.min(100, parseInt(fc.value,10)||80)) : undefined,
            showEarlyLate: !!(showEL && showEL.checked),
            noFail: !!(noFail && noFail.checked),
            speedMod: speedMod ? Math.max(0.5, Math.min(2.0, parseFloat(speedMod.value)||1.0)) : undefined,
            uiScaleOverride: uiOverride,
            performanceMode: !!(perfMode && perfMode.checked),
            noOverlapsDuringHolds: !!(noOverlapHolds && noOverlapHolds.checked)
        };
        if (window.EDMSettings && typeof window.EDMSettings.set === 'function') {
            window.EDMSettings.set(settingsUpdate);
        }
        // Refresh computed UI CSS variables to apply scale immediately
        if (window.EDMUIScale && window.EDMUIScale.refresh) {
            try { window.EDMUIScale.refresh(); } catch(_) {}
        }
        this._back();
    }

    _back() {
        this.stateManager.switchState('menu');
    }

    _onKeyDown(e) {
        if (e.code === 'Escape') {
            e.preventDefault();
            this._back();
        } else if (e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            this._saveAndBack();
        }
    }

    onExit() {
        window.removeEventListener('keydown', this._keyHandler);
        this.uiManager.hide();
    }

    update() {}
    render() {}
    handleInput() {}
}
window.EDMOptionsScene = EDMOptionsScene;