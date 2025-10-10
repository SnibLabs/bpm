(function(){
  function drawVectorArrow(ctx, x, y, r, dir, hit){
    ctx.save();

    // Centralized color
    const color = (window.EDMUtils && typeof window.EDMUtils.arrowColor === 'function') ? window.EDMUtils.arrowColor(dir) : '#ffffff';

    // Draw glow background
    const glowGrad = ctx.createRadialGradient(x, y, 0, x, y, r * 1.2);
    glowGrad.addColorStop(0, color + (hit ? '60' : '90'));
    glowGrad.addColorStop(1, color + '00');

    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Draw main circle
    ctx.globalAlpha = hit ? 0.7 : 0.95;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Draw arrow glyph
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
    ctx.moveTo(0, -r * 0.9);           // Top point
    ctx.lineTo(r * 0.42, 0);           // Right wing tip
    ctx.lineTo(r * 0.18, 0);           // Right wing inner
    ctx.lineTo(r * 0.18, r * 0.74);    // Right shaft
    ctx.lineTo(-r * 0.18, r * 0.74);   // Left shaft
    ctx.lineTo(-r * 0.18, 0);          // Left wing inner
    ctx.lineTo(-r * 0.42, 0);          // Left wing tip
    ctx.closePath();

    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = hit ? 0.75 : 0.95;
    ctx.fill();

    ctx.restore();
  }

  function drawNote(ctx, renderer, x, y, r, dir, hit){
    // Always use vector arrows for now - they're reliable and look good
    drawVectorArrow(ctx, x, y, r, dir, hit);
  }

  window.EDMNoteDrawers = { drawNote };
})();