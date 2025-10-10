(function(){
  function buildGradients(renderer){ if (window.EDMNoteCachesGradients) window.EDMNoteCachesGradients.build(renderer); }
  function buildStrips(renderer){ if (window.EDMNoteCachesStrips) window.EDMNoteCachesStrips.build(renderer); }
  function buildVignettes(renderer){ if (window.EDMNoteCachesVignettes) window.EDMNoteCachesVignettes.build(renderer); }
  function buildNoteSprites(renderer){ if (window.EDMNoteCachesSprites) window.EDMNoteCachesSprites.build(renderer); }
  function getNoteSprite(renderer, dir, r){ return window.EDMNoteCachesSprites ? window.EDMNoteCachesSprites.get(renderer, dir, r) : null; }
  function rebuildStaticLayer(renderer){ if (window.EDMNoteStaticLayer) window.EDMNoteStaticLayer.rebuild(renderer); }
  window.EDMNoteCaches = { buildGradients, buildStrips, buildVignettes, buildNoteSprites, getNoteSprite, rebuildStaticLayer };
})();