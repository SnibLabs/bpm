class EDMStateManager {
    constructor() {
        this.currentState = 'menu';
        this.states = {};
    }
    registerState(name, obj) {
        this.states[name] = obj;
    }
    switchState(name, ...args) {
        if (this.states[this.currentState] && typeof this.states[this.currentState].onExit === 'function') {
            this.states[this.currentState].onExit();
        }
        this.currentState = name;
        if (this.states[name] && typeof this.states[name].onEnter === 'function') {
            this.states[name].onEnter(...args);
        }
    }
    update(dt) {
        if (this.states[this.currentState] && typeof this.states[this.currentState].update === 'function') {
            this.states[this.currentState].update(dt);
        }
    }
    render(ctx) {
        if (this.states[this.currentState] && typeof this.states[this.currentState].render === 'function') {
            this.states[this.currentState].render(ctx);
        }
    }
    handleInput(event) {
        if (this.states[this.currentState] && typeof this.states[this.currentState].handleInput === 'function') {
            this.states[this.currentState].handleInput(event);
        }
    }
}
window.EDMStateManager = EDMStateManager;