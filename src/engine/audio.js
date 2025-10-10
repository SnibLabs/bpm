(function(){
  const Game = window.Game;
  const opts = Game.Storage.get('options', { useLatencyAlignment: true, userLatencyMs: 0 });
  const AudioClock = {
    startedAt: 0,
    running: false,
    start(){ if(this.running) return; this.startedAt = performance.now(); this.running = true; },
    stop(){ this.running = false; },
    tAudio(){ if(!this.running) return 0; return performance.now() - this.startedAt; }
  };
  Game.Options = Game.Options || {};
  Game.Options.state = { useLatencyAlignment: !!opts.useLatencyAlignment, userLatencyMs: opts.userLatencyMs|0 };
  Game.Options.toggleLatencyAlignment = function(){
    const s = Game.Options.state; s.useLatencyAlignment = !s.useLatencyAlignment;
    Game.Storage.set('options', s);
  };
  Game.Options.clearChartCache = function(){ Game.Storage.clearChartCache(); };
  Game.Audio = { Clock: AudioClock };
})();
