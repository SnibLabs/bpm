(function(){
  // Simple rhythm utilities for BPM estimation and beat grid fitting
  function median(arr){
    if(!arr || !arr.length) return 0;
    const a = arr.slice().sort((x,y)=>x-y);
    const mid = Math.floor(a.length/2);
    return a.length%2? a[mid] : 0.5*(a[mid-1]+a[mid]);
  }
  function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

  function estimateBPM(beatTimes){
    if(!beatTimes || beatTimes.length<2) return 120;
    const intervals = [];
    for(let i=0;i<beatTimes.length-1;i++){ intervals.push(beatTimes[i+1]-beatTimes[i]); }
    let med = median(intervals);
    if(med<=0) return 120;
    // Handle occasional double/half-beat detection by constraining into a sensible BPM range
    let bpm = 60/med;
    // Normalize to common EDM range
    while(bpm < 80) bpm *= 2;
    while(bpm > 180) bpm *= 0.5;
    return bpm;
  }
  function phaseError(beatTimes, period, phase){
    let err = 0;
    for(let i=0;i<beatTimes.length;i++){
      const t = beatTimes[i];
      const k = Math.round((t - phase) / period);
      const grid = phase + k*period;
      const d = Math.abs(t - grid);
      err += d;
    }
    return err / Math.max(1, beatTimes.length);
  }
  function fitPhase(beatTimes, period){
    if(!beatTimes || beatTimes.length===0) return 0;
    const steps = 240; // ~1-3ms resolution depending on period
    let bestPhase = 0;
    let bestErr = Infinity;
    for(let s=0;s<steps;s++){
      const ph = (s/steps) * period;
      const e = phaseError(beatTimes, period, ph);
      if(e < bestErr){ bestErr = e; bestPhase = ph; }
    }
    return bestPhase;
  }
  function buildBeatGrid(duration, period, phase){
    const out = [];
    if(period<=0 || duration<=0) return out;
    let t = phase;
    // Start slightly before 0 so the first positive grid line appears early
    while(t < -period) t += period;
    while(t <= duration){ out.push(t); t += period; }
    return out;
  }
  function quantizeTimes(times, period, phase, tolerance=0.08){
    const set = new Set();
    for(let i=0;i<times.length;i++){
      const t = times[i];
      const k = Math.round((t - phase) / period);
      const q = phase + k*period;
      if(Math.abs(t - q) <= tolerance){
        // round to milliseconds for stability
        const qFixed = Math.round(q*1000)/1000;
        set.add(qFixed);
      }
    }
    return Array.from(set).sort((a,b)=>a-b);
  }

  window.EDMRhythm = { estimateBPM, fitPhase, buildBeatGrid, quantizeTimes };
})();