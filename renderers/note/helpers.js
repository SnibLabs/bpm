(function(){
  function makeOff(w=1,h=1){
    try { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w,h); } catch(_) {}
    try { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; } catch(_) {}
    return { width: w, height: h, getContext: () => ({ fillRect: () => {}, clearRect: () => {}, createRadialGradient: () => ({ addColorStop: () => {} }) }) };
  }
  function rgba(hex, a){
    const c = String(hex||'').replace('#','');
    const r = parseInt(c.substring(0,2)||'00',16);
    const g = parseInt(c.substring(2,4)||'00',16);
    const b = parseInt(c.substring(4,6)||'00',16);
    return 'rgba('+r+','+g+','+b+','+(a||0)+')';
  }
  function arrowAngle(dir){
    switch(dir){
      case 'up': return 0;
      case 'down': return Math.PI;
      case 'left': return -Math.PI/2;
      case 'right': return Math.PI/2;
      default: return 0;
    }
  }
  window.EDMNoteHelpers = { makeOff, rgba, arrowAngle };
})();