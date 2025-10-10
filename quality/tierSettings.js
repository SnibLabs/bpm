(function(){
  const dprScaleByTier = { high: 1.0, medium: 0.88, low: 0.75 };
  const settingsByTier = {
    high: {
      shadowMul: 1.0,
      bgFps: 20,
      djFps: 16,
      particleMul: 1.0,
      particleFrameBudget: 160,
      hudGlowMul: 1.0,
      trailMul: 1.0,
      reflectionMul: 1.0,
      pulseMul: 1.0,
      holdGlowEnabled: true,
      noteSpriteTierCount: 3
    },
    medium: {
      shadowMul: 0.65,
      bgFps: 12,
      djFps: 12,
      particleMul: 0.65,
      particleFrameBudget: 128,
      hudGlowMul: 0.75,
      trailMul: 0.7,
      reflectionMul: 0.8,
      pulseMul: 0.9,
      holdGlowEnabled: false,
      noteSpriteTierCount: 3
    },
    low: {
      shadowMul: 0.0,
      bgFps: 8,
      djFps: 8,
      particleMul: 0.45,
      particleFrameBudget: 104,
      hudGlowMul: 0.55,
      trailMul: 0.5,
      reflectionMul: 0.6,
      pulseMul: 0.85,
      holdGlowEnabled: false,
      noteSpriteTierCount: 2
    }
  };
  function smoothingQuality(shadowMul){
    try {
      const s = Number(shadowMul || 0);
      return (s === 0) ? 'low' : (s < 0.85 ? 'medium' : 'high');
    } catch(_) { return 'low'; }
  }
  window.EDMQualityTierSettings = { dprScaleByTier, settingsByTier, smoothingQuality };
})();