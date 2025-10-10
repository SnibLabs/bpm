(function(){
  // 10-step difficulty planning and grid-based chart generation for perfect alignment
  function planForLevel(levelIdx, settings){
    // levelIdx: 0..9 (mapped to Difficulty 1..10)
    const level = (levelIdx|0) + 1;
    const diff = (settings && settings.difficulty ? settings.difficulty : 'normal').toLowerCase();
    // Base knobs per level (streams and density scale up gradually)
    const plans = [
      // 1..10
      { name:'Easy 1',  subdiv:1, density:0.50, maxRepeat:1,  useSections:true,  doubleRate:0.00, stream16:false, holds:0.10 },
      { name:'Easy 2',  subdiv:1, density:0.75, maxRepeat:1,  useSections:false, doubleRate:0.00, stream16:false, holds:0.12 },
      { name:'Easy 3',  subdiv:1, density:1.00, maxRepeat:1,  useSections:false, doubleRate:0.00, stream16:false, holds:0.14 },
      { name:'Normal 4',subdiv:2, density:0.45, maxRepeat:1,  useSections:false, doubleRate:0.02, stream16:false, holds:0.16 },
      { name:'Normal 5',subdiv:2, density:0.60, maxRepeat:1,  useSections:false, doubleRate:0.03, stream16:false, holds:0.18 },
      { name:'Normal 6',subdiv:2, density:0.78, maxRepeat:2,  useSections:false, doubleRate:0.05, stream16:true,  holds:0.18 },
      { name:'Hard 7',  subdiv:2, density:0.95, maxRepeat:2,  useSections:false, doubleRate:0.07, stream16:true,  holds:0.20 },
      { name:'Hard 8',  subdiv:4, density:0.50, maxRepeat:2,  useSections:false, doubleRate:0.08, stream16:true,  holds:0.22 },
      { name:'Expert 9',subdiv:4, density:0.68, maxRepeat:2,  useSections:false, doubleRate:0.10, stream16:true,  holds:0.22 },
      { name:'Expert 10',subdiv:4, density:0.85, maxRepeat:2, useSections:false, doubleRate:0.12, stream16:true,  holds:0.24 }
    ];
    const base = plans[Math.max(1, Math.min(10, level)) - 1];

    // Respect Level 1 options override for UX continuity
    if (level === 1 && settings) {
      base.density = (settings.l1Density && settings.l1Density==='everyOther') ? 0.5 : 1.0;
      base.useSections = !!settings.sectionsMode;
      base.maxRepeat = (settings.noTripleJacks===false) ? 2 : 1; // 1 prevents triple-jacks
    }

    // Tiny tweak by global difficulty (does NOT change judgment windows here; visual density only)
    const mul = (diff === 'easy') ? 0.9 : (diff === 'hard') ? 1.1 : 1.0;
    return Object.assign({}, base, { density: Math.max(0.2, Math.min(1.0, base.density * mul)) });
  }

  // Build a subdivided grid: beatGrid is 1/4 notes; subdiv = 1|2|4 -> quarter|eighth|sixteenth
  function subdivideGrid(beatGrid, subdiv){
    if (!Array.isArray(beatGrid) || beatGrid.length === 0) return [];
    const s = Math.max(1, Math.min(4, subdiv|0));
    if (s === 1) return beatGrid.slice();
    const out = [];
    for (let i = 0; i < beatGrid.length - 1; i++) {
      const t0 = beatGrid[i];
      const t1 = beatGrid[i+1];
      const step = (t1 - t0) / s;
      for (let k = 0; k < s; k++) out.push(t0 + k * step);
    }
    // include last beat
    out.push(beatGrid[beatGrid.length - 1]);
    return out;
  }

  // Choose note times from the (subdivided) grid according to density and simple musical heuristics
  function generateFromGrid(beatGrid, plan, songDuration, settings){
    const dirsAll = ['up','down','left','right'];
    const chart = [];
    const g = subdivideGrid(beatGrid, plan.subdiv);
    const introBuffer = 1.0; // seconds: keep first second clean
    const sectionLenMeasures = 8; // used if useSections
    let last1 = null, last2 = null;

    for (let gi = 0; gi < g.length; gi++) {
      const t = g[gi];
      if (t < introBuffer || t > songDuration - 0.25) continue;

      // Probability gate for density
      if (Math.random() > plan.density) continue;

      // Optional: prefer downbeats when density is low at high levels
      if (plan.subdiv >= 4 && plan.density < 0.6) {
        // For dense subdivision but low density, lightly favor indices divisible by subdiv
        const prefer = (gi % plan.subdiv) === 0 ? 0.75 : 0.60;
        if (Math.random() > prefer) continue;
      }

      // Allowed lanes (Sections mode U/D then L/R alternating every 8 measures)
      let allowed = dirsAll;
      if (plan.useSections) {
        const beatIndex = gi / (plan.subdiv|1); // approx grid index in beats
        const measureIndex = Math.floor(beatIndex / 4);
        const sectionIndex = Math.floor(measureIndex / sectionLenMeasures) % 2;
        allowed = sectionIndex === 0 ? ['up','down'] : ['left','right'];
      }

      // Pick direction with anti-jack constraint
      let dir = allowed[(Math.random() * allowed.length) | 0];
      if (plan.maxRepeat <= 1) {
        if (last1 && last2 && last1 === last2 && dir === last1) {
          const alt = allowed.filter(d => d !== last1);
          if (alt.length) dir = alt[(Math.random() * alt.length) | 0];
        } else if (dir === last1 && Math.random() < 0.5) {
          const alt2 = allowed.filter(d => d !== last1);
          if (alt2.length) dir = alt2[(Math.random() * alt2.length) | 0];
        }
      } else {
        // allow up to 2 repeats but still try to vary
        if (dir === last1 && Math.random() < 0.35) {
          const alt3 = allowed.filter(d => d !== last1);
          if (alt3.length) dir = alt3[(Math.random() * alt3.length) | 0];
        }
      }
      last2 = last1; last1 = dir;

      chart.push({ time: Math.round(t*1000)/1000, dir });
    }

    return chart;
  }

  window.EDMChartAudit = { planForLevel, generateFromGrid };
})();