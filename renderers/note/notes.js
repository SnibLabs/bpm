(function(){
  if (!window.EDMNoteRenderer) return;
  const proto = window.EDMNoteRenderer.prototype;

  function _validDir(dir){ return dir === 'left' || dir === 'right' || dir === 'up' || dir === 'down'; }

  proto.renderNotes = function(notes, currentSongTime, fallTime, startIdx = 0){
    if (!Array.isArray(notes) || notes.length === 0) return;

    // Guard fallTime to avoid division-by-zero artifacts
    if (!Number.isFinite(fallTime) || fallTime <= 0) fallTime = 1.0;

    const ctx = this.ctx;
    const canvas = this.canvas;

    // Note size based on canvas dimensions
    const r = Math.max(0.04 * Math.min(canvas.width, canvas.height), 18);

    // Culling bounds - don't draw notes outside visible area
    const topCull = -r * 2;
    const bottomCull = canvas.height + r * 2;

    // Movement speed calculation
    const speed = (canvas.height * 0.8) / fallTime;
    const trailLen = Math.max(0, Math.min(canvas.height * 0.22, speed * 0.22));

    ctx.save();

    let warnCount = 0; // cap warnings per frame

    // Draw all notes
    for (let i = startIdx || 0; i < notes.length; i++) {
      const note = notes[i];

      // Basic shape validation
      if (!note || !_validDir(note.dir) || typeof note.getY !== 'function') {
        if (warnCount < 4) { console.warn('[RenderNotes] Skipping malformed note at index', i, note); warnCount++; }
        continue;
      }

      try {
        // Skip notes that have been judged and missed
        if (note.judged && !note.hit) continue;

        if (note.type === 'hold') {
          const yHead = note.getY(currentSongTime, fallTime);
          const yTail = (typeof note.getTailY === 'function') ? note.getTailY(currentSongTime, fallTime) : yHead;

          // Cull notes outside visible area
          if (yHead > bottomCull) break;
          if (yTail < topCull) continue;

          const x = note.x;
          if (!Number.isFinite(x)) { if (warnCount < 4) { console.warn('[RenderNotes] Invalid X for hold note at', i, x); warnCount++; } continue; }
          const bodyW = Math.max(6, r * 0.85);

          // Draw hold body (connecting line)
          const y0 = Math.min(yHead, yTail);
          const y1 = Math.max(yHead, yTail);

          if (y1 > y0) {
            ctx.save();
            ctx.globalAlpha = 0.8;

            // Create gradient for hold body
            const grad = ctx.createLinearGradient(x, y0, x, y1);
            const color = this._getArrowColor(note.dir);
            grad.addColorStop(0, color + '80'); // Semi-transparent
            grad.addColorStop(1, color + 'FF'); // Solid

            ctx.fillStyle = grad;
            ctx.fillRect(x - bodyW/2, y0, bodyW, y1 - y0);
            ctx.restore();
          }

          // Draw hold head and tail
          this._drawSingleNote(ctx, x, yHead, r, note.dir, note.hit);
          this._drawSingleNote(ctx, x, yTail, r * 0.7, note.dir, false); // Smaller tail

          // Dev guard: mark dynamic note draw
          try { if (window.EDMDevGuard && typeof window.EDMDevGuard.register === 'function') window.EDMDevGuard.register('dynamic','notes',`hold:${note.dir}:${i}`); } catch(_) {}
          continue;
        }

        // Handle regular tap notes
        const y = note.getY(currentSongTime, fallTime);

        // Cull notes outside visible area
        if (y < topCull) continue;
        if (y > bottomCull) break;

        // Draw trail if note is moving
        if (trailLen > 2 && y < canvas.height) {
          const x = note.x;
          if (!Number.isFinite(x)) { if (warnCount < 4) { console.warn('[RenderNotes] Invalid X for tap note at', i, x); warnCount++; } continue; }
          const y0 = Math.max(0, y - trailLen);
          const y1 = y;

          if (y1 > y0) {
            ctx.save();
            ctx.globalAlpha = 0.6;

            // Create gradient trail
            const grad = ctx.createLinearGradient(x, y0, x, y1);
            const color = this._getArrowColor(note.dir);
            grad.addColorStop(0, color + '00'); // Transparent at top
            grad.addColorStop(1, color + '80'); // Semi-transparent at bottom

            const trailW = Math.max(4, r * 0.6);
            ctx.fillStyle = grad;
            ctx.fillRect(x - trailW/2, y0, trailW, y1 - y0);
            ctx.restore();
          }
        }

        // Draw the note itself
        this._drawSingleNote(ctx, note.x, y, r, note.dir, note.hit);
        // Dev guard: mark dynamic note draw
        try { if (window.EDMDevGuard && typeof window.EDMDevGuard.register === 'function') window.EDMDevGuard.register('dynamic','notes',`tap:${note.dir}:${i}`); } catch(_) {}
      } catch (e) {
        if (warnCount < 4) { console.warn('[RenderNotes] Error drawing note at index', i, e); warnCount++; }
      }
    }

    ctx.restore();
  };

  // Helper method to draw a single note
  proto._drawSingleNote = function(ctx, x, y, r, dir, hit) {
    ctx.save();

    // Get color for this direction
    const color = this._getArrowColor(dir);

    // Draw glow background
    const glowGrad = ctx.createRadialGradient(x, y, 0, x, y, r * 1.5);
    glowGrad.addColorStop(0, color + (hit ? '60' : '80'));
    glowGrad.addColorStop(1, color + '00');

    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Draw main note circle
    ctx.fillStyle = color;
    ctx.globalAlpha = hit ? 0.7 : 1.0;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Draw arrow shape
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this._getArrowAngle(dir));

    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = hit ? 0.8 : 1.0;

    // Draw arrow shape
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.7);           // Top point
    ctx.lineTo(r * 0.4, r * 0.1);     // Right wing
    ctx.lineTo(r * 0.15, r * 0.1);    // Right inner
    ctx.lineTo(r * 0.15, r * 0.6);    // Right bottom
    ctx.lineTo(-r * 0.15, r * 0.6);   // Left bottom
    ctx.lineTo(-r * 0.15, r * 0.1);   // Left inner
    ctx.lineTo(-r * 0.4, r * 0.1);    // Left wing
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    ctx.restore();
  };

  // Helper to get color for arrow direction (strictly centralized)
  proto._getArrowColor = function(dir) {
    return (window.EDMUtils && typeof window.EDMUtils.arrowColor === 'function') ? window.EDMUtils.arrowColor(dir) : '#ffffff';
  };

  // Helper to get rotation angle for arrow direction
  proto._getArrowAngle = function(dir) {
    switch(dir) {
      case 'left': return -Math.PI / 2;  // -90 degrees
      case 'down': return Math.PI;       // 180 degrees
      case 'up': return 0;               // 0 degrees
      case 'right': return Math.PI / 2;  // 90 degrees
      default: return 0;
    }
  };
})();