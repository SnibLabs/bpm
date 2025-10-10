(function(){
  function rgba(hex, a){
    const c = String(hex||'').replace('#','');
    const r = parseInt(c.substring(0,2)||'00',16);
    const g = parseInt(c.substring(2,4)||'00',16);
    const b = parseInt(c.substring(4,6)||'00',16);
    return 'rgba('+r+','+g+','+b+','+(a||0)+')';
  }

  function applyThemeOverlay(renderer, ctx){
    const intensity = (window.EDMSettings && typeof window.EDMSettings.flashIntensity === 'function')
      ? window.EDMSettings.flashIntensity() : 'high';
    if (intensity === 'off') return;
    const mul = intensity === 'low' ? 0.6 : 1.0;
    const flow = renderer._flowBoost01 || 0;
    const fever = renderer._feverTheme || 0;
    if (flow <= 0 && fever <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const flowColor = (flow < 0.34) ? '#00f2fe' : (flow < 0.67 ? '#7209b7' : '#ffe066');
    const flowAlpha = 0.10 * mul + 0.25 * flow * mul;
    ctx.fillStyle = rgba(flowColor, flowAlpha);
    ctx.fillRect(0,0,renderer.canvas.width,renderer.canvas.height);
    if (fever > 0){
      const feverAlpha = (0.08 + 0.22 * fever) * mul;
      ctx.fillStyle = rgba('#ffd166', feverAlpha);
      ctx.fillRect(0,0,renderer.canvas.width,renderer.canvas.height);
    }
    ctx.restore();
  }

  window.EDMBackgroundHelpers = { rgba, applyThemeOverlay };
})();