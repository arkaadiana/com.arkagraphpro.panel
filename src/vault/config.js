(function (root) {
    'use strict';

    const DEFAULT_CATEGORIES = ['VFX', 'Motion', 'Text', 'Transitions', 'Overlays', '3D'];
    const DEFAULT_PREFS = {
        rootPath: '',
        collectFootage: false,
        insertAtCti: true,
        autoConsolidate: true,
        autoFit: false,
        captureMode: 'current',
        lastHub: 'precomps',
        favorites: [],
        customCategories: []
    };

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function getNodePathAndOs() {
        try {
            const nodeRequire = typeof root.require === 'function' ? root.require : (typeof require === 'function' ? require : null);
            if (!nodeRequire) return null;
            return {
                path: nodeRequire('path'),
                os: nodeRequire('os')
            };
        } catch (e) {
            return null;
        }
    }

    function getDefaultRootPath() {
        const node = getNodePathAndOs();
        if (node && node.path && node.os) {
            return node.path.join(node.os.homedir(), 'Documents', 'ArkaVault');
        }
        return '/ArkaVault';
    }

    function mergePrefs(raw) {
        const merged = clone(DEFAULT_PREFS);
        if (!raw || typeof raw !== 'object') return merged;
        if (typeof raw.rootPath === 'string') merged.rootPath = raw.rootPath.trim();
        if (typeof raw.collectFootage === 'boolean') merged.collectFootage = raw.collectFootage;
        if (typeof raw.insertAtCti === 'boolean') merged.insertAtCti = raw.insertAtCti;
        if (typeof raw.autoConsolidate === 'boolean') merged.autoConsolidate = raw.autoConsolidate;
        if (typeof raw.autoFit === 'boolean') merged.autoFit = raw.autoFit;
        if (raw.captureMode === 'midpoint' || raw.captureMode === 'current') merged.captureMode = raw.captureMode;
        if (raw.lastHub === 'precomps' || raw.lastHub === 'icons' || raw.lastHub === 'sfx' || raw.lastHub === 'mockups') merged.lastHub = raw.lastHub;
        if (Array.isArray(raw.favorites)) {
            merged.favorites = raw.favorites.filter(function (id) { return typeof id === 'string' && id; });
        }
        if (Array.isArray(raw.customCategories)) {
            const seenCat = {};
            merged.customCategories = raw.customCategories
                .map(function (c) { return typeof c === 'string' ? c.trim() : ''; })
                .filter(function (c) {
                    if (!c) return false;
                    const k = c.toLowerCase();
                    if (seenCat[k]) return false;
                    seenCat[k] = true;
                    return true;
                });
        }
        return merged;
    }

    function loadPrefs() {
        const storage = root.ArkaGraphStorageHelper;
        if (!storage || typeof storage.read !== 'function') {
            return clone(DEFAULT_PREFS);
        }
        return mergePrefs(storage.read(['vault'], DEFAULT_PREFS));
    }

    function savePrefs(patch) {
        const current = loadPrefs();
        const next = mergePrefs(Object.assign({}, current, patch || {}));
        const storage = root.ArkaGraphStorageHelper;
        if (storage && typeof storage.write === 'function') {
            storage.write(['vault'], next);
        }
        return next;
    }

    function resolveRootPath(prefs) {
        const active = prefs || loadPrefs();
        if (active && active.rootPath) return active.rootPath;
        return getDefaultRootPath();
    }

    root.ArkaGraphVaultConfig = {
        DEFAULT_CATEGORIES: DEFAULT_CATEGORIES.slice(),
        DEFAULT_PREFS: clone(DEFAULT_PREFS),
        getDefaultRootPath: getDefaultRootPath,
        loadPrefs: loadPrefs,
        savePrefs: savePrefs,
        resolveRootPath: resolveRootPath
    };
})(typeof window !== 'undefined' ? window : globalThis);
