class EDMUIManager {
    constructor(overlayDiv) {
        this.overlayDiv = overlayDiv;
        this.hide();
    }
    show(html) {
        this.overlayDiv.innerHTML = html;
        this.overlayDiv.style.display = 'block';
    }
    hide() {
        this.overlayDiv.innerHTML = '';
        this.overlayDiv.style.display = 'none';
    }
}
window.EDMUIManager = EDMUIManager;