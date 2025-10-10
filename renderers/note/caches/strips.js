(function(){
  const H = () => window.EDMNoteHelpers;
  function build(renderer){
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
  window.EDMNoteCachesStrips = { build };
})();