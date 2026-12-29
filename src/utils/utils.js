(function () {
    'use strict';
    const AG = window.AG;
    AG.clone = function (value) {
        return window.ArkaGraphEngine.clone(value);
    };
    AG.cssVar = function (name, fallback) {
        const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return value || fallback;
    };
    AG.dpr = function () {
        return window.devicePixelRatio || 1;
    };
    AG.debounce = function (fn, wait) {
        let timer = null;
        return function () {
            const ctx = this;
            const args = arguments;
            if (timer) clearTimeout(timer);
            timer = setTimeout(function () {
                timer = null;
                fn.apply(ctx, args);
            }, wait || 120);
        };
    };
    AG.observeGridCards = function (gridEl, selector) {
        if (!gridEl || typeof IntersectionObserver !== 'function') return;
        if (gridEl._agCardObserver) {
            gridEl._agCardObserver.disconnect();
        }
        const obs = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
            });
        }, { root: gridEl, threshold: 0.01 });
        gridEl._agCardObserver = obs;
        gridEl.querySelectorAll(selector || '.preset-card').forEach(function (el) {
            obs.observe(el);
        });
    };
    AG.bindFilterSearch = function (inputEl, clearBtnEl, onSearch) {
        if (!inputEl) return;
        function syncClear() {
            if (clearBtnEl) clearBtnEl.classList.toggle('hidden', !inputEl.value);
        }
        const debounced = AG.debounce(function (val) {
            if (typeof onSearch === 'function') onSearch(val);
        }, 120);
        inputEl.addEventListener('input', function (e) {
            syncClear();
            debounced(e.target.value);
        });
        if (clearBtnEl) {
            clearBtnEl.addEventListener('click', function () {
                inputEl.value = '';
                syncClear();
                if (typeof onSearch === 'function') onSearch('');
                inputEl.focus();
            });
        }
        syncClear();
    };
    AG.syncSliderFill = function (el) {
        if (!el || el.type !== 'range') return;
        const min = el.min !== '' ? Number(el.min) : 0;
        const max = el.max !== '' ? Number(el.max) : 100;
        const val = Number(el.value);
        if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(val) || max <= min) {
            el.style.setProperty('--slider-pct', '0%');
            return;
        }
        const pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
        el.style.setProperty('--slider-pct', pct.toFixed(1) + '%');
    };
    AG.syncAllSliderFills = function (rootEl) {
        const target = rootEl || document;
        if (!target || typeof target.querySelectorAll !== 'function') return;
        target.querySelectorAll('input[type="range"]').forEach(function (el) {
            AG.syncSliderFill(el);
        });
    };
})();