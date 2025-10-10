(function(){
  const H = () => window.EDMNoteHelpers;
  function build(renderer){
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
  window.EDMNoteCachesVignettes = { build };
})();