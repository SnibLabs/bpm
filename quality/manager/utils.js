(function(){
  function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
  function frameMs(qm){
    const samples = qm.samples || [];
    const idx = ((qm.index||0) - 1 + samples.length) % samples.length;
    return samples[idx] || 16.67;
  }
  function avgMsOver(qm, windowMs){
    const perFrame = frameMs(qm) || 16.67;
    const frames = Math.max(10, Math.min(qm.sampleCount || 0, Math.floor(windowMs / Math.max(1, perFrame))));
    let sum = 0;
    for (let i = 0; i < frames; i++) {
      const idx = ((qm.index||0) - 1 - i + (qm.samples||[]).length) % (qm.samples||[]).length;
      sum += (qm.samples||[])[idx];
    }
    return frames > 0 ? (sum / frames) : 16.67;
  }
  window.EDMQualityInternals = window.EDMQualityInternals || {};
  window.EDMQualityInternals.utils = { clamp, frameMs, avgMsOver };
})();