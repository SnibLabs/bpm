(function(){
  if (!window.EDMNoteRenderer) return;
  const proto = window.EDMNoteRenderer.prototype;
  
  proto.renderNoteLanes = function(noteLaneX, yStart, yEnd){
    const ctx = this.ctx;
    const canvas = this.canvas;
    
    // Draw lane guides
    ctx.save();

    // Centralized colors
    const laneColor = (dir) => (window.EDMUtils && window.EDMUtils.arrowColor) ? window.EDMUtils.arrowColor(dir) : '#ffffff';

    // Draw vertical lane guides in the canonical order
    const dirs = (window.EDMConstants && window.EDMConstants.DIRECTIONS) ? window.EDMConstants.DIRECTIONS : ['left','down','up','right'];
    for (let i = 0; i < dirs.length; i++) {
      const dir = dirs[i];
      const x = noteLaneX[dir];
      const color = laneColor(dir);
      
      // Draw faint vertical guide line
      ctx.strokeStyle = color + '20'; // Very transparent
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, yStart);
      ctx.lineTo(x, yEnd);
      ctx.stroke();
      
      // Draw subtle glow along the lane
      const grad = ctx.createLinearGradient(x - 30, yStart, x + 30, yStart);
      grad.addColorStop(0, color + '00');
      grad.addColorStop(0.5, color + '10');
      grad.addColorStop(1, color + '00');
      
      ctx.fillStyle = grad;
      ctx.fillRect(x - 30, yStart, 60, yEnd - yStart);

      // Dev guard: lane draw
      try { if (window.EDMDevGuard && typeof window.EDMDevGuard.register === 'function') window.EDMDevGuard.register('dynamic','lanes',dir); } catch(_) {}
    }
    
    // Draw judgment line (where notes are hit)
    ctx.strokeStyle = '#ffffff40';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(canvas.width * 0.15, yEnd);
    ctx.lineTo(canvas.width * 0.85, yEnd);
    ctx.stroke();
    
    // Add subtle glow to judgment line
    const judgeGrad = ctx.createLinearGradient(0, yEnd - 10, 0, yEnd + 10);
    judgeGrad.addColorStop(0, '#ffffff00');
    judgeGrad.addColorStop(0.5, '#ffffff20');
    judgeGrad.addColorStop(1, '#ffffff00');
    
    ctx.fillStyle = judgeGrad;
    ctx.fillRect(canvas.width * 0.15, yEnd - 10, canvas.width * 0.7, 20);
    
    ctx.restore();
    
    // Handle lane flashes for GREAT/PERFECT hits
    if (this._laneFlashes && this._laneFlashes.length > 0) {
      const now = window.EDMUtils ? window.EDMUtils.now() : Date.now();
      
      for (let i = this._laneFlashes.length - 1; i >= 0; i--) {
        const flash = this._laneFlashes[i];
        const elapsed = now - flash.start;
        const progress = elapsed / flash.duration;
        
        // Remove expired flashes
        if (progress >= 1) {
          this._laneFlashes.splice(i, 1);
          continue;
        }
        
        // Only flash for GREAT/PERFECT
        const label = String(flash.label || '').toUpperCase();
        if (label !== 'GREAT' && label !== 'PERFECT') continue;
        
        // Flash intensity
        const intensity = (window.EDMSettings && typeof window.EDMSettings.flashIntensity === 'function')
            ? window.EDMSettings.flashIntensity() : 'high';
        if (intensity === 'off') continue;
        
        const mul = intensity === 'low' ? 0.3 : 0.6;
        const alpha = (1 - progress) * mul;
        
        // Draw lane flash
        const x = noteLaneX[flash.dir];
        const color = laneColor(flash.dir);
        
        const c = this.ctx; // local alias for safety
        c.save();
        c.globalCompositeOperation = 'screen';
        c.globalAlpha = alpha;
        
        // Vertical flash
        const flashGrad = c.createLinearGradient(x - 40, yStart, x + 40, yStart);
        flashGrad.addColorStop(0, color + '00');
        flashGrad.addColorStop(0.5, color + 'FF');
        flashGrad.addColorStop(1, color + '00');
        
        c.fillStyle = flashGrad;
        c.fillRect(x - 40, yStart, 80, yEnd - yStart);
        
        c.restore();
      }
    }
  };
})();