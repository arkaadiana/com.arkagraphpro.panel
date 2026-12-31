(function () {
    'use strict';
    const AG = window.AG;

    function handleReloadDismissal() {
        try {
            if (sessionStorage.getItem('ag_reloaded') !== '1') return;
            sessionStorage.removeItem('ag_reloaded');
            if (AG.state && AG.state.activeView !== 'graph') {
                const graphTab = document.querySelector('.main-view-tab[data-view="graph"]');
                if (graphTab) graphTab.click();
            }
            const reloadBackdrop = document.getElementById('reload-dialog-backdrop');
            let dismissed = false;
            function dismissReloadModal() {
                if (dismissed) return;
                dismissed = true;
                if (reloadBackdrop) {
                    reloadBackdrop.classList.add('closing');
                    window.setTimeout(function () {
                        reloadBackdrop.classList.add('hidden');
                        reloadBackdrop.classList.remove('closing');
                    }, 160);
                }
                if (typeof AG.setStatus === 'function') {
                    const doneMsg = (AG.i18n && typeof AG.i18n.t === 'function') ? AG.i18n.t('settings.reloadDoneStatus') : 'EXTENSION REFRESHED';
                    AG.setStatus(doneMsg + ' ✓', 'ok');
                }
            }
            let minDone = false;
            let hostDone = false;
            function maybeDismiss() {
                if (minDone && hostDone) dismissReloadModal();
            }
            window.setTimeout(function () {
                minDone = true;
                maybeDismiss();
            }, 220);
            window.setTimeout(dismissReloadModal, 850);
            if (AG.csInterface && typeof AG.csInterface.evalScript === 'function' && typeof SystemPath !== 'undefined') {
                try {
                    const extRoot = AG.csInterface.getSystemPath(SystemPath.EXTENSION).replace(/\\/g, '/');
                    AG.csInterface.evalScript('try { $.evalFile(new File("' + extRoot + '/host/index.jsx")); } catch(e) {}', function () {
                        hostDone = true;
                        maybeDismiss();
                    });
                } catch (eReloadHost) {
                    hostDone = true;
                }
            } else {
                hostDone = true;
            }
        } catch (eReloadEnter) {
            const reloadBackdrop = document.getElementById('reload-dialog-backdrop');
            if (reloadBackdrop) reloadBackdrop.classList.add('hidden');
        }
    }

    function safeInit(fn) {
        try {
            if (typeof fn === 'function') fn();
        } catch (err) {
            if (typeof console !== 'undefined' && typeof console.error === 'function') {
                console.error(err);
            }
        }
    }

    function init() {
        try {
            safeInit(function () { AG.initSecurity(); });
            safeInit(function () { if (typeof AG.initHistory === 'function') AG.initHistory(); });
            safeInit(function () { if (typeof AG.initShortcuts === 'function') AG.initShortcuts(); });
            safeInit(function () { if (AG.commandPalette && typeof AG.commandPalette.init === 'function') AG.commandPalette.init(); });
            safeInit(function () { if (AG.inspector && typeof AG.inspector.init === 'function') AG.inspector.init(); });
            safeInit(function () { AG.initSettingsFeatures(); });
            safeInit(function () { if (AG.tutorial && typeof AG.tutorial.init === 'function') AG.tutorial.init(); });
            safeInit(function () { if (AG.updater && typeof AG.updater.init === 'function') AG.updater.init(); });
            safeInit(function () { AG.bindCanvasEvents(); });
            safeInit(function () { AG.bindSliderEvents(); });
            safeInit(function () { AG.bindUiEvents(); });
            safeInit(function () {
                const moreBtn = document.getElementById('btn-canvas-tools-more');
                const toolsMenu = document.getElementById('canvas-tools');
                if (!moreBtn || !toolsMenu) return;
                const setOpen = function (open) {
                    toolsMenu.classList.toggle('is-open', open);
                    moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
                };
                moreBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    setOpen(!toolsMenu.classList.contains('is-open'));
                });
                toolsMenu.addEventListener('click', function () {
                    setOpen(false);
                });
                document.addEventListener('click', function (e) {
                    if (!toolsMenu.classList.contains('is-open')) return;
                    if (!toolsMenu.contains(e.target) && e.target !== moreBtn) {
                        setOpen(false);
                    }
                });
                document.addEventListener('keydown', function (e) {
                    if (e.key === 'Escape' && toolsMenu.classList.contains('is-open')) {
                        setOpen(false);
                    }
                });
            });
            safeInit(function () { if (AG.initAnchorTools) AG.initAnchorTools(); });
            safeInit(function () { AG.initPresetFeatures(); });
            safeInit(function () { if (typeof AG.initShakeFeatures === 'function') AG.initShakeFeatures(); });
            safeInit(function () { if (AG.vault && typeof AG.vault.init === 'function') AG.vault.init(); });
            safeInit(function () { if (AG.icons && typeof AG.icons.init === 'function') AG.icons.init(); });
            safeInit(function () { if (AG.sfx && typeof AG.sfx.init === 'function') AG.sfx.init(); });
            safeInit(function () { if (AG.mockups && typeof AG.mockups.init === 'function') AG.mockups.init(); });
            safeInit(function () { AG.setSliderValue('bake-steps', AG.state.bakeSteps); });
            safeInit(function () { AG.syncLoopInputs(); });
            safeInit(function () { AG.refreshApplyButton(); });
            safeInit(function () { AG.syncCurrentInputs(); });
            safeInit(function () { AG.resizeCanvas(); });
            safeInit(function () { AG.refreshFps(); });
        } finally {
            handleReloadDismissal();
        }
        let fpsBusy = false;
        const fpsTimer = window.setInterval(function () {
            if (document.hidden || fpsBusy || (AG.state && AG.state.isProjectBusy)) return;
            fpsBusy = true;
            Promise.resolve(AG.refreshFps()).finally(function () { fpsBusy = false; });
        }, 5000);
        let observer = null;
        if (typeof ResizeObserver === 'function') {
            observer = new ResizeObserver(AG.resizeCanvas);
            observer.observe(AG.dom.canvasContainer);
        }
        window.addEventListener('resize', AG.resizeCanvas);
        window.addEventListener('unload', function () {
            clearInterval(fpsTimer);
            if (observer) observer.disconnect();
            window.removeEventListener('resize', AG.resizeCanvas);
            clearTimeout(AG.statusTimer);
        });
    }

    window.addEventListener('load', init);
})();
