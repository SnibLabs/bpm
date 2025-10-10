(function(){
  function chooseTier(currentTier, fps){
    let tier = currentTier;
    if (fps < 50 && tier !== 'low') tier = 'low';
    else if (fps < 56 && tier === 'high') tier = 'medium';
    else if (fps > 58 && tier === 'medium') tier = 'high';
    else if (fps > 54 && tier === 'low') tier = 'medium';
    return tier;
  }
  window.EDMQualityInternals = window.EDMQualityInternals || {};
  window.EDMQualityInternals.hysteresis = { chooseTier };
})();