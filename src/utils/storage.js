(function(){
  const NS = 'rhythm.debug.';
  function set(key, val){ try{ localStorage.setItem(NS+key, JSON.stringify(val)); }catch(e){} }
  function get(key, fallback){ try{ const v = localStorage.getItem(NS+key); return v? JSON.parse(v) : fallback; }catch(e){ return fallback; } }
  function del(key){ try{ localStorage.removeItem(NS+key); }catch(e){} }
  function clearChartCache(){
    try{
      const keys = Object.keys(localStorage);
      for(const k of keys){ if(k.startsWith(NS+'chartCache:')) localStorage.removeItem(k); }
    }catch(e){}
  }
  window.Game = window.Game || {};
  window.Game.Storage = { set, get, del, clearChartCache, NS };
})();
