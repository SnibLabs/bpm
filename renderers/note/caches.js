(function(){
  const H = () => window.EDMNoteHelpers;

  function buildGradients(renderer){
    const ctx = renderer.ctx;
    const { yEnd } = renderer._geom;
    const h = Math.max(2, Math.round(renderer.canvas.height * 0.012));
    const y = yEnd - h * 0.5;
    const g1 = ctx.createLinearGradient(0, y - h, 0, y + h);
    g1.addColorStop(0, H().rgba('#ffffff', 1.0));
    g1.addColorStop(0.5, H().rgba('#ffffff', 1.0));
    g1.addColorStop(1, H().rgba('#ffffff', 1.0));
    renderer._grads.reflection = { grad: g1, h, y };

    const rBot = renderer.canvas.height * 0.16;
    const gyBot = yEnd + rBot * 0.3;
    const g2 = ctx.createRadialGradient(renderer.canvas.width/2, gyBot, 0, renderer.canvas.width/2, gyBot, rBot);
    g2.addColorStop(0, H().rgba('#ffd166', 1.0));
    g2.addColorStop(1, H().rgba('#ffd166', 0));
    renderer._grads.feverBottom = { grad: g2, rBot, gyBot };
  }

  function buildStrips(renderer){
    const baseR = Math.max(0.04 * Math.min(renderer.canvas.width, renderer.canvas.height), 18);
    const trailW = Math.max(6, baseR * 0.85) | 0;
    const holdW = Math.max(6, baseR * 0.85) | 0;
    const glowW = Math.max(4, Math.round(holdW * 0.9));
    const texH = 256;
    const dirs = ['left','down','up','right'];
    for (const dir of dirs){
      const color = window.EDMUtils.arrowColor(dir);
      // Trail strip (fades along length)
      let tcv = renderer._trailStrips[dir];
      if (!tcv) tcv = H().makeOff(Math.max(1, trailW), texH);
      if (tcv.width !== Math.max(1, trailW) || tcv.height !== texH) { tcv.width = Math.max(1, trailW); tcv.height = texH; }
      const tctx = tcv.getContext('2d');
      if (tctx){
        tctx.globalCompositeOperation = 'source-over';
        tctx.clearRect(0,0,tcv.width,tcv.height);
        const tg = tctx.createLinearGradient(0, 0, 0, texH);
        tg.addColorStop(0.0, H().rgba(color, 0.0));
        tg.addColorStop(0.6, H().rgba(color, 0.18 * (renderer._q.trailMul || 1)));
        tg.addColorStop(1.0, H().rgba(color, 0.35 * (renderer._q.trailMul || 1)));
        tctx.fillStyle = tg;
        tctx.fillRect(0, 0, tcv.width, tcv.height);
        renderer._trailStrips[dir] = tcv;
      }
      // Hold body strip (base body)
      let hcv = renderer._holdStrips[dir];
      if (!hcv) hcv = H().makeOff(Math.max(1, holdW), texH);
      if (hcv.width !== Math.max(1, holdW) || hcv.height !== texH) { hcv.width = Math.max(1, holdW); hcv.height = texH; }
      const hctx = hcv.getContext('2d');
      if (hctx){
        hctx.globalCompositeOperation = 'source-over';
        hctx.clearRect(0,0,hcv.width,hcv.height);
        const hg = hctx.createLinearGradient(0, 0, 0, texH);
        hg.addColorStop(0.0, H().rgba(color, 0.12));
        hg.addColorStop(0.6, H().rgba(color, 0.24));
        hg.addColorStop(1.0, H().rgba(color, 0.12));
        hctx.fillStyle = hg;
        hctx.fillRect(0, 0, hcv.width, hcv.height);
        renderer._holdStrips[dir] = hcv;
      }
      // Hold glow strip (white edge -> colored core -> white edge)
      if (!renderer._holdGlowStrips) renderer._holdGlowStrips = {};
      let gcv = renderer._holdGlowStrips[dir];
      if (!gcv) gcv = H().makeOff(Math.max(1, glowW), texH);
      if (gcv.width !== Math.max(1, glowW) || gcv.height !== texH) { gcv.width = Math.max(1, glowW); gcv.height = texH; }
      const gctx = gcv.getContext('2d');
      if (gctx){
        gctx.globalCompositeOperation = 'source-over';
        gctx.clearRect(0,0,gcv.width,gcv.height);
        const gg = gctx.createLinearGradient(0, 0, 0, texH);
        gg.addColorStop(0.0, H().rgba('#ffffff', 0.12));
        gg.addColorStop(0.5, H().rgba(color, 0.32));
        gg.addColorStop(1.0, H().rgba('#ffffff', 0.12));
        gctx.fillStyle = gg;
        gctx.fillRect(0, 0, gcv.width, gcv.height);
        renderer._holdGlowStrips[dir] = gcv;
      }
    }
  }

  function buildVignettes(renderer){
    renderer._vignetteTex = {};
    const { noteLaneX, yStart, yEnd } = renderer._geom;
    const dirs = ['left','down','up','right'];
    for (const dir of dirs){
      const x = noteLaneX[dir];
      const col = window.EDMUtils.arrowColor(dir);
      const rTop = renderer.canvas.height * 0.16;
      const gyTop = yStart - rTop * 0.4;
      const wTop = Math.max(10, Math.max(0.018 * renderer.canvas.width, 14) * 1.2) * 4.0;
      const texTop = H().makeOff(Math.ceil(wTop), Math.ceil(rTop*2));
      const tctx = texTop.getContext('2d');
      const gTop = tctx.createRadialGradient(wTop/2, rTop*0.6, 0, wTop/2, rTop*0.6, rTop);
      gTop.addColorStop(0, H().rgba(col, 1));
      gTop.addColorStop(1, H().rgba(col, 0));
      tctx.globalCompositeOperation = 'source-over';
      tctx.clearRect(0,0,texTop.width,texTop.height);
      tctx.fillStyle = gTop;
      tctx.fillRect(0,0,texTop.width,texTop.height);

      const rBot = renderer.canvas.height * 0.12;
      const gyBot = yEnd + rBot * 0.45;
      const wBot = Math.max(10, Math.max(0.018 * renderer.canvas.width, 14) * 1.2) * 3.2;
      const texBot = H().makeOff(Math.ceil(wBot), Math.ceil(rBot*2));
      const bctx = texBot.getContext('2d');
      const gBot = bctx.createRadialGradient(wBot/2, rBot*0.55, 0, wBot/2, rBot*0.55, rBot);
      gBot.addColorStop(0, H().rgba(col, 1));
      gBot.addColorStop(1, H().rgba(col, 0));
      bctx.globalCompositeOperation = 'source-over';
      bctx.clearRect(0,0,texBot.width,texBot.height);
      bctx.fillStyle = gBot;
      bctx.fillRect(0,0,texBot.width,texBot.height);

      renderer._vignetteTex[dir] = {
        top: { canvas: texTop, w: texTop.width, h: texTop.height, r: rTop, gy: gyTop },
        bottom: { canvas: texBot, w: texBot.width, h: texBot.height, r: rBot, gy: gyBot },
        x
      };
    }
  }

  function buildNoteSprites(renderer){
    const baseR = Math.max(0.04 * Math.min(renderer.canvas.width, renderer.canvas.height), 18);
    const count = Math.max(1, Math.min(5, renderer._q.noteSpriteTierCount || 3));
    let scales;
    if (count >= 3) scales = [0.85, 1.0, 1.20];
    else if (count === 2) scales = [0.90, 1.15];
    else scales = [1.0];
    const tiers = scales.map(s => Math.round(baseR * s));
    renderer._noteSprites.tiers = tiers;
    const dirs = ['left','down','up','right'];
    function makeArrowPath(ctx, size, dir){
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
    function drawBaseSprite(r, dir, pressed){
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
      makeArrowPath(cctx, r*0.76, dir);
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
    for (const dir of dirs){
      renderer._noteSprites.byDir[dir] = {};
      for (const r of tiers){
        const normal = drawBaseSprite(r, dir, false);
        const pressed = drawBaseSprite(r, dir, true);
        renderer._noteSprites.byDir[dir][r] = { normal, pressed };
      }
    }
  }

  function getNoteSprite(renderer, dir, r){
    if (!renderer._noteSprites || !renderer._noteSprites.tiers || renderer._noteSprites.tiers.length === 0) buildNoteSprites(renderer);
    let nearest = renderer._noteSprites.tiers[0];
    for (const t of renderer._noteSprites.tiers){ if (Math.abs(t - r) < Math.abs(nearest - r)) nearest = t; }
    const entry = (renderer._noteSprites.byDir[dir] || {})[nearest];
    return entry || null;
  }

  function rebuildStaticLayer(renderer){
    const sl = renderer._staticLayer;
    const sctx = sl.ctx;
    sl.canvas.width = renderer.canvas.width;
    sl.canvas.height = renderer.canvas.height;
    sctx.clearRect(0,0,sl.canvas.width,sl.canvas.height);

    const { noteLaneX, yStart, yEnd } = renderer._geom;
    const laneWidth = Math.max(0.018 * renderer.canvas.width, 14);
    const colors = ['#00f2fe', '#f72585', '#7209b7', '#ffe066'];
    const alpha = Math.min(0.6, 0.18 + 0.22 * renderer._flowBoost01);

    sctx.save();
    for (let i = 0; i < 4; ++i){
      sctx.beginPath();
      sctx.moveTo(noteLaneX[i], yStart-0.05*renderer.canvas.height);
      sctx.lineTo(noteLaneX[i], yEnd+0.06*renderer.canvas.height);
      sctx.lineWidth = laneWidth;
      sctx.strokeStyle = colors[i];
      sctx.globalAlpha = alpha;
      sctx.stroke();
    }
    sctx.restore();

    const arrowDirs = ['left','down','up','right'];
    const rBase = Math.max(0.055 * Math.min(renderer.canvas.width, renderer.canvas.height), 28);
    for (let i = 0; i < 4; ++i){
      const dir = arrowDirs[i];
      const x = noteLaneX[dir];
      const y = yEnd;
      const imgObj = getNoteSprite(renderer, dir, rBase);
      const img = imgObj ? imgObj.normal : null;
      if (img){
        const w = rBase*2, h = rBase*2;
        sctx.drawImage(img, x - w/2, y - h/2, w, h);
      }
    }

    sl.valid = true;
  }

  window.EDMNoteCaches = { buildGradients, buildStrips, buildVignettes, buildNoteSprites, getNoteSprite, rebuildStaticLayer };
})();