(function(){
  function updateHQPlus(qm, fps){
    const U = window.EDMQualityInternals.utils;
    if (qm.tier !== 'high') { qm._hqPlusActive = false; qm._hqPlusTimerMs = 0; return; }
    if (fps >= qm._hqPlusMinFps) {
      qm._hqPlusTimerMs += (U.frameMs(qm) || 16.67);
      if (!qm._hqPlusActive && qm._hqPlusTimerMs >= qm._hqPlusSustainMs) {
        qm._hqPlusActive = true;
        qm._fineScale = Math.min(qm._hqPlusTarget, qm._fineMax * 1.045);
        qm._markScaleDirty();
      }
    } else {
      qm._hqPlusTimerMs = 0;
      if (qm._hqPlusActive && fps < qm._dropExitFps) {
        qm._hqPlusActive = false;
        qm._fineScale = Math.min(1.0, qm._fineScale);
        qm._markScaleDirty();
      }
    }
  }
  window.EDMQualityInternals = window.EDMQualityInternals || {};
  window.EDMQualityInternals.hqPlus = { updateHQPlus };
})();