(function(){
  function adjustFineScale(qm, fps, now){
    const U = window.EDMQualityInternals.utils;
    if (now - qm._lastFineAdjustAt < qm._adjustIntervalMs) return;
    const targetFps = 60;
    const error = (targetFps - fps) / targetFps;
    let delta = -error * 0.12;
    delta = Math.max(-0.03, Math.min(0.03, delta));

    let min = qm._fineMin;
    let max = qm._fineMax;
    if (qm._hqPlusActive) { max = Math.min(1.15, Math.max(qm._hqPlusTarget, max)); }

    const next = U.clamp(qm._fineScale + delta, min, max);
    if (Math.abs(next - qm._fineScale) > 0.02) {
      qm._fineScale = next;
      qm._markScaleDirty();
    }
    qm._lastFineAdjustAt = now;
  }
  window.EDMQualityInternals = window.EDMQualityInternals || {};
  window.EDMQualityInternals.fineScale = { adjustFineScale };
})();