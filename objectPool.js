class EDMObjectPool {
  constructor(factoryFn, resetFn, initialSize = 0) {
    this._factory = factoryFn || (() => ({}));
    this._reset = resetFn || (() => {});
    this._free = [];
    for (let i = 0; i < initialSize; i++) {
      this._free.push(this._factory());
    }
  }
  acquire() {
    return this._free.length ? this._free.pop() : this._factory();
  }
  release(obj) {
    if (!obj) return;
    try { this._reset(obj); } catch(_) {}
    this._free.push(obj);
  }
  warm(count) {
    for (let i = 0; i < count; i++) this._free.push(this._factory());
  }
  available() { return this._free.length; }
}
window.EDMObjectPool = EDMObjectPool;