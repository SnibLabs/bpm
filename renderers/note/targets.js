(function(){
  if (!window.EDMNoteRenderer) return;
  const proto = window.EDMNoteRenderer.prototype;
  
  // Render target receptors and hold-progress overlays
  // Updated signature: renderTargets(arrowDirs, activeKeyMap, noteLaneX, yEnd, holdProgByDir)
  proto.renderTargets = function(arrowDirs, activeKeyMap, noteLaneX, yEnd){
    const holdProgByDir = arguments[4] || null; // optional fifth arg
    const ctx = this.ctx;
    const r = Math.max(0.055 * Math.min(this.canvas.width, this.canvas.height), 28) * (this._pulse ? this._pulse.scale : 1);

    // Draw target arrows for each lane
    for (let i = 0; i < arrowDirs.length; i++) {
      const dir = arrowDirs[i];
      const x = noteLaneX[dir];
      const y = yEnd;

      // Draw base target arrow
      this._drawTargetArrow(ctx, x, y, r, dir, false);

      // Draw pressed state if key is active
      if (activeKeyMap && activeKeyMap[dir]) {
        this._drawTargetArrow(ctx, x, y, r * 0.9, dir, true);
      }

      // Hold-progress overlay (fill ring) when sustaining a hold
      if (holdProgByDir && typeof holdProgByDir[dir] === 'number') {
        const p = Math.max(0, Math.min(1, holdProgByDir[dir]));
        if (p > 0) {
          const color = (window.EDMUtils && window.EDMUtils.arrowColor) ? window.EDMUtils.arrowColor(dir) : '#ffffff';
          ctx.save();
          ctx.lineWidth = Math.max(2, r * 0.14);
          ctx.strokeStyle = '#00000040';
          ctx.beginPath();
          ctx.arc(x, y, r * 0.98, -Math.PI/2, -Math.PI/2 + Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.95;
          ctx.beginPath();
          ctx.arc(x, y, r * 0.98, -Math.PI/2, -Math.PI/2 + Math.PI * 2 * p);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Dev guard: mark dynamic targets draw per lane
      try { if (window.EDMDevGuard && typeof window.EDMDevGuard.register === 'function') window.EDMDevGuard.register('dynamic','targets',dir); } catch(_) {}
    }
  };
  
  // Helper method to draw target arrows
  proto._drawTargetArrow = function(ctx, x, y, r, dir, pressed) {
    ctx.save();

    // Centralized color
    const color = (window.EDMUtils && typeof window.EDMUtils.arrowColor === 'function') ? window.EDMUtils.arrowColor(dir) : '#ffffff';

    // Draw outer glow ring
    if (!pressed) {
      const glowGrad = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 1.3);
      glowGrad.addColorStop(0, color + '40');
      glowGrad.addColorStop(1, color + '00');

      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw target ring
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.globalAlpha = pressed ? 1.0 : 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Draw inner fill if pressed
    if (pressed) {
      ctx.fillStyle = color + '40';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw arrow shape
    ctx.translate(x, y);

    // Rotation angles for each direction
    const angles = {
      'left': -Math.PI / 2,  // -90 degrees
      'down': Math.PI,       // 180 degrees  
      'up': 0,               // 0 degrees
      'right': Math.PI / 2   // 90 degrees
    };
    ctx.rotate(angles[dir] || 0);

    // Draw arrow shape
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.6);           // Top point
    ctx.lineTo(r * 0.3, r * 0.1);      // Right wing tip
    ctx.lineTo(r * 0.12, r * 0.1);     // Right wing inner
    ctx.lineTo(r * 0.12, r * 0.4);     // Right shaft
    ctx.lineTo(-r * 0.12, r * 0.4);    // Left shaft
    ctx.lineTo(-r * 0.12, r * 0.1);    // Left wing inner
    ctx.lineTo(-r * 0.3, r * 0.1);     // Left wing tip
    ctx.closePath();

    ctx.fillStyle = pressed ? '#ffffff' : color;
    ctx.globalAlpha = pressed ? 0.9 : 0.7;
    ctx.fill();

    ctx.restore();
  };
})();