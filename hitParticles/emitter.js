(function(){
  function spawnBurst(system, x, y, dir, label){
    const baseColor = window.EDMUtils.arrowColor(dir);
    let count;
    switch(label) {
      case 'PERFECT': count = 26; break;
      case 'GREAT': count = 20; break;
      case 'GOOD': count = 14; break;
      case 'OK': count = 10; break;
      default: count = 0; break;
    }
    count = Math.floor(count * system._q.particleMul);
    if (count <= 0) return;
    const H = system.canvas.height;
    const speedMin = 0.35 * H;
    const speedMax = 0.9 * H;
    const lifeMin = 0.28;
    const lifeMax = 0.55;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const vx = Math.cos(a) * spd;
      const vy = Math.sin(a) * spd * 0.8;
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      const size = Math.max(2, Math.random() * (H * 0.006)) * (label === 'PERFECT' ? 1.25 : 1.0);
      const p = system._pool.acquire();
      p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.t = 0; p.size = size; p.color = baseColor; p.dir = dir; p.label = label;
      system.active.push(p);
      if (system.active.length > system.maxParticles) {
        const old = system.active.shift();
        system._pool.release(old);
      }
    }
  }
  window.EDMHitEmitter = { spawnBurst };
})();