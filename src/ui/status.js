(function () {
    'use strict';
    const AG = window.AG;

    function setStatus(message, type) {
        AG.dom.status.textContent = message;
        AG.dom.status.title = message;
        AG.dom.status.setAttribute('role', 'status');
        AG.dom.status.setAttribute('aria-live', 'polite');
        AG.dom.status.className = type || '';
        if (AG.statusTimer) clearTimeout(AG.statusTimer);
        AG.statusTimer = null;
        if (!type && /\.\.\.$/.test(message)) return;
        AG.statusTimer = window.setTimeout(function () {
            const readyText = (AG.i18n && typeof AG.i18n.t === 'function') ? AG.i18n.t('status.ready') : 'Ready';
            AG.dom.status.textContent = readyText;
            AG.dom.status.title = '';
            AG.dom.status.className = '';
        }, 3000);
    }

    AG.setStatus = setStatus;
})();
