(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    let activeHandler = null;
    let keyBound = false;

    function getElements() {
        return {
            backdrop: document.getElementById('ag-confirm-backdrop'),
            dialog: document.getElementById('ag-confirm-dialog'),
            title: document.getElementById('ag-confirm-title'),
            description: document.getElementById('ag-confirm-description'),
            close: document.getElementById('ag-confirm-close'),
            cancel: document.getElementById('ag-confirm-cancel'),
            confirm: document.getElementById('ag-confirm-ok')
        };
    }

    function isOpen() {
        const els = getElements();
        return !!(els.backdrop && !els.backdrop.classList.contains('hidden'));
    }

    function close(cancelled) {
        const els = getElements();
        if (els.backdrop) {
            els.backdrop.classList.add('hidden');
        }
        const cb = activeHandler;
        activeHandler = null;
        if (cancelled && cb && typeof cb.onCancel === 'function') {
            cb.onCancel();
        }
    }

    function bindEvents(els) {
        if (!els.backdrop || els.backdrop.dataset.bound === '1') return;
        els.backdrop.dataset.bound = '1';

        if (els.close) {
            els.close.addEventListener('click', function () { close(true); });
        }
        if (els.cancel) {
            els.cancel.addEventListener('click', function () { close(true); });
        }
        els.backdrop.addEventListener('click', function (e) {
            if (e.target === els.backdrop) close(true);
        });
        if (els.confirm) {
            els.confirm.addEventListener('click', function () {
                const cb = activeHandler;
                activeHandler = null;
                if (els.backdrop) els.backdrop.classList.add('hidden');
                if (cb && typeof cb.onConfirm === 'function') {
                    cb.onConfirm();
                }
            });
        }
        if (!keyBound && typeof document !== 'undefined') {
            keyBound = true;
            document.addEventListener('keydown', function (e) {
                if (!isOpen()) return;
                if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    close(true);
                }
            }, true);
        }
    }

    function confirmModal(opts) {
        const cfg = opts || {};
        const els = getElements();
        if (!els.backdrop || !els.dialog) {
            if (typeof cfg.onConfirm === 'function') cfg.onConfirm();
            return;
        }
        bindEvents(els);

        const isDanger = cfg.tone !== 'accent';
        els.dialog.classList.toggle('is-danger', isDanger);
        if (els.title) els.title.textContent = cfg.title || 'Confirm Action';
        if (els.description) els.description.textContent = cfg.description || 'Are you sure you want to proceed?';
        if (els.cancel) els.cancel.textContent = cfg.cancelLabel || 'Cancel';
        if (els.confirm) {
            els.confirm.textContent = cfg.confirmLabel || (isDanger ? 'Delete' : 'Confirm');
            els.confirm.classList.toggle('danger', isDanger);
            els.confirm.classList.toggle('accent', !isDanger);
        }

        activeHandler = {
            onConfirm: cfg.onConfirm,
            onCancel: cfg.onCancel
        };

        els.backdrop.classList.remove('hidden');
        if (els.cancel) els.cancel.focus();
    }

    AG.confirmModal = confirmModal;
    AG.closeConfirmModal = function () { close(true); };
})(typeof window !== 'undefined' ? window : globalThis);
