(function(){
  const H = () => window.EDMNoteHelpers;
  function build(renderer){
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
  window.EDMNoteCachesGradients = { build };
})();