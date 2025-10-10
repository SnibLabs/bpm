(function(){
  const H = () => window.EDMNoteHelpers;
  function _makeArrowPath(ctx, size, dir){
    ctx.save();
    ctx.translate(0,0);
    ctx.rotate(H().arrowAngle(dir));
    ctx.beginPath();
    ctx.moveTo(0, -size*0.91);
    ctx.lineTo(size*0.42, 0);
    ctx.lineTo(size*0.19, 0);
    ctx.lineTo(size*0.19, size*0.77);
    ctx.lineTo(-size*0.19, size*0.77);
    ctx.lineTo(-size*0.19, 0);
    ctx.lineTo(-size*0.42, 0);
    ctx.closePath();
    ctx.restore();
  }
  function _drawBaseSprite(r, dir, pressed){
    const diam = Math.ceil(r*2.2);
    const cv = H().makeOff(diam, diam);
    const cctx = cv.getContext('2d');
    const cx = diam/2, cy = diam/2;
    const color = window.EDMUtils.arrowColor(dir);
    const g = cctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const innerAlpha = pressed ? 1.0 : 0.9;
    g.addColorStop(0.0, H().rgba(color, innerAlpha));
    g.addColorStop(1.0, H().rgba(color, 0));
    cctx.fillStyle = g;
    cctx.fillRect(cx - r, cy - r, r*2, r*2);
    cctx.save();
    cctx.translate(cx, cy);
    _makeArrowPath(cctx, r*0.76, dir);
    cctx.fillStyle = pressed ? '#ffffff' : color;
    cctx.globalAlpha = pressed ? 0.85 : 0.96;
    cctx.fill();
    if (pressed){
      const ir = r * 0.62;
      cctx.lineWidth = Math.max(1, Math.round(r * 0.10));
      cctx.strokeStyle = H().rgba('#ffffff', 0.35);
      cctx.beginPath();
      cctx.arc(0, 0, ir, 0, Math.PI * 2);
      cctx.stroke();
    }
    cctx.restore();
    return cv;
  }
  function build(renderer){
    const baseR = Math.max(0.04 * Math.min(renderer.canvas.width, renderer.canvas.height), 18);
    const count = Math.max(1, Math.min(5, renderer._q.noteSpriteTierCount || 3));
    let scales;
    if (count >= 3) scales = [0.85, 1.0, 1.20];
    else if (count === 2) scales = [0.90, 1.15];
    else scales = [1.0];
    const tiers = scales.map(s => Math.round(baseR * s));
    renderer._noteSprites.tiers = tiers;
    const dirs = ['left','down','up','right'];
    for (const dir of dirs){
      renderer._noteSprites.byDir[dir] = {};
      for (const r of tiers){
        const normal = _drawBaseSprite(r, dir, false);
        const pressed = _drawBaseSprite(r, dir, true);
        renderer._noteSprites.byDir[dir][r] = { normal, pressed };
      }
    }
  }
  function get(renderer, dir, r){
    if (!renderer._noteSprites || !renderer._noteSprites.tiers || renderer._noteSprites.tiers.length === 0) build(renderer);
    let nearest = renderer._noteSprites.tiers[0];
    for (const t of renderer._noteSprites.tiers){ if (Math.abs(t - r) < Math.abs(nearest - r)) nearest = t; }
    const entry = (renderer._noteSprites.byDir[dir] || {})[nearest];
    return entry || null;
  }
  window.EDMNoteCachesSprites = { build, get };
})();