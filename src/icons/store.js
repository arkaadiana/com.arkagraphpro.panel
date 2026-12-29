(function (root) {
    'use strict';

    const OFFLINE_CATEGORIES = ['Arrows', 'Media', 'Shapes', 'UI & Edit', 'Social', 'Files & Tech'];

    const CATEGORY_RULES = [
        {
            cat: 'Arrows',
            terms: ['arrow', 'chevron', 'corner', 'move', 'undo', 'redo', 'refresh', 'rotate', 'repeat', 'shuffle', 'merge', 'split', 'external-link', 'download', 'upload', 'log-in', 'log-out', 'expand', 'shrink', 'minimize', 'maximize', 'trending', 'step-', 'skip-', 'flip-', 'orbit', 'git-']
        },
        {
            cat: 'Media',
            terms: ['play', 'pause', 'stop', 'volume', 'mute', 'mic', 'music', 'audio', 'video', 'film', 'clapperboard', 'camera', 'aperture', 'image', 'picture', 'tv', 'radio', 'headphones', 'speaker', 'disc', 'cast', 'airplay', 'screencast', 'rewind', 'fast-forward', 'captions', 'subtitles', 'sliders', 'Equalizer', 'waveform', 'cassette', 'album', 'focus', 'crop']
        },
        {
            cat: 'Shapes',
            terms: ['circle', 'square', 'triangle', 'hexagon', 'pentagon', 'octagon', 'diamond', 'star', 'heart', 'sparkles', 'sparkle', 'zap', 'flame', 'sun', 'moon', 'cloud', 'droplet', 'snowflake', 'crown', 'gem', 'shapes', 'box', 'cube', 'cylinder', 'cone', 'pyramid', 'asterisk', 'plus', 'minus', 'hash', 'cross', 'infinity', 'spiral']
        },
        {
            cat: 'UI & Edit',
            terms: ['check', 'search', 'zoom', 'settings', 'cog', 'wrench', 'hammer', 'pencil', 'pen', 'highlighter', 'eraser', 'brush', 'paint', 'palette', 'pipette', 'scissors', 'lasso', 'wand', 'layers', 'layout', 'grid', 'columns', 'rows', 'panel', 'sidebar', 'menu', 'more', 'ellipsis', 'filter', 'sort', 'eye', 'lock', 'unlock', 'key', 'shield', 'trash', 'copy', 'paste', 'save', 'bookmark', 'flag', 'pin', 'link', 'unlink', 'toggle', 'grip', 'cursor', 'pointer', 'hand']
        },
        {
            cat: 'Social',
            terms: ['mail', 'inbox', 'send', 'share', 'message', 'chat', 'phone', 'call', 'user', 'users', 'contact', 'at-sign', 'bell', 'thumbs-up', 'thumbs-down', 'smile', 'laugh', 'frown', 'meh', 'award', 'trophy', 'gift', 'globe', 'map', 'navigation', 'compass', 'rss', 'podcast', 'megaphone', 'speech', 'badge', 'verified']
        },
        {
            cat: 'Files & Tech',
            terms: ['file', 'folder', 'archive', 'book', 'notebook', 'clipboard', 'calendar', 'clock', 'timer', 'watch', 'hourglass', 'alarm', 'code', 'terminal', 'braces', 'brackets', 'cpu', 'database', 'server', 'hard-drive', 'wifi', 'bluetooth', 'battery', 'plug', 'monitor', 'laptop', 'tablet', 'smartphone', 'printer', 'qr-code', 'barcode', 'chart', 'activity', 'dollar', 'shopping', 'cart', 'bag', 'credit-card', 'wallet', 'receipt', 'tag', 'tags', 'package']
        }
    ];

    function classifyIconName(name, existingCats) {
        const cats = Array.isArray(existingCats) ? existingCats.slice() : [];
        const lower = String(name || '').toLowerCase();
        for (let i = 0; i < CATEGORY_RULES.length; i++) {
            const rule = CATEGORY_RULES[i];
            if (cats.indexOf(rule.cat) !== -1) continue;
            for (let j = 0; j < rule.terms.length; j++) {
                if (lower.indexOf(rule.terms[j].toLowerCase()) !== -1) {
                    cats.push(rule.cat);
                    break;
                }
            }
        }
        return cats;
    }

    function detectIconStyle(body) {
        if (root.ArkaGraphSvgParser && typeof root.ArkaGraphSvgParser.detectIconStyle === 'function') {
            return root.ArkaGraphSvgParser.detectIconStyle(body);
        }
        const raw = String(body || '');
        const hasStrokeAttr = /\bstroke\s*=\s*["'](?!none["'])[^"']+["']/i.test(raw);
        const hasSolidFill = /\bfill\s*=\s*["'](?!none["'])[^"']+["']/i.test(raw);
        if (hasStrokeAttr && !hasSolidFill) return 'stroke';
        if (hasStrokeAttr && hasSolidFill) return 'mixed';
        return 'fill';
    }

    const DEFAULT_PREFS = {
        source: 'offline',
        size: 256,
        strokeWidth: 4,
        color: '#FFFFFF',
        addTrimPaths: true,
        insertAtCti: true,
        favorites: [],
        recent: []
    };

    const MAX_RECENT = 60;
    const MAX_SEARCH_CACHE = 40;
    const MAX_ICON_CACHE = 600;

    let offlinePackCache = null;
    let offlineListCache = null;
    let diskIconCache = null;
    let diskSearchCache = null;

    function clone(val) {
        return JSON.parse(JSON.stringify(val));
    }

    function getNodeModules() {
        try {
            const nodeRequire = typeof root.require === 'function' ? root.require : (typeof require === 'function' ? require : null);
            if (!nodeRequire) return null;
            return {
                fs: nodeRequire('fs'),
                path: nodeRequire('path'),
                os: nodeRequire('os')
            };
        } catch (e) {
            return null;
        }
    }

    function ensureDir(fs, path, dirPath) {
        if (!dirPath || fs.existsSync(dirPath)) return;
        const parent = path.dirname(dirPath);
        if (parent && parent !== dirPath && !fs.existsSync(parent)) {
            ensureDir(fs, path, parent);
        }
        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath);
        }
    }

    function getExtensionRoot() {
        try {
            if (root.AG && root.AG.csInterface && typeof root.SystemPath !== 'undefined') {
                return root.AG.csInterface.getSystemPath(root.SystemPath.EXTENSION);
            }
            if (typeof root.CSInterface === 'function' && typeof root.SystemPath !== 'undefined') {
                return (new root.CSInterface()).getSystemPath(root.SystemPath.EXTENSION);
            }
        } catch (e) {}
        return '';
    }

    function getCacheDir() {
        const node = getNodeModules();
        if (!node) return '';
        let baseDir = '';
        try {
            if (root.AG && root.AG.csInterface && typeof root.SystemPath !== 'undefined') {
                baseDir = root.AG.csInterface.getSystemPath(root.SystemPath.USER_DATA);
            } else if (typeof root.CSInterface === 'function' && typeof root.SystemPath !== 'undefined') {
                baseDir = (new root.CSInterface()).getSystemPath(root.SystemPath.USER_DATA);
            }
        } catch (e) {}
        if (!baseDir && node.os && typeof node.os.homedir === 'function') {
            baseDir = node.os.homedir();
        }
        if (!baseDir) return '';
        return node.path.join(baseDir, 'ArkaGraph', 'icon-cache');
    }

    function normalizeColor(hex) {
        let raw = String(hex || '#FFFFFF').trim();
        if (!raw.startsWith('#')) raw = '#' + raw;
        if (/^#[0-9A-Fa-f]{6}$/.test(raw)) return raw.toUpperCase();
        if (/^#[0-9A-Fa-f]{3}$/.test(raw)) {
            return ('#' + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3]).toUpperCase();
        }
        return '#FFFFFF';
    }

    function normalizeFavItem(item) {
        if (!item) return null;
        if (typeof item === 'string') {
            const parts = item.split(':');
            const prefix = parts.length > 1 ? parts[0] : 'lucide';
            const name = parts.length > 1 ? parts.slice(1).join(':') : item;
            return { id: prefix + ':' + name, prefix: prefix, name: name };
        }
        if (typeof item === 'object' && item.id) {
            const parts = String(item.id).split(':');
            const prefix = item.prefix || (parts.length > 1 ? parts[0] : 'lucide');
            const name = item.name || (parts.length > 1 ? parts.slice(1).join(':') : item.id);
            const rec = { id: prefix + ':' + name, prefix: prefix, name: name };
            if (typeof item.body === 'string' && item.body) rec.body = item.body;
            if (typeof item.width === 'number') rec.width = item.width;
            if (typeof item.height === 'number') rec.height = item.height;
            return rec;
        }
        return null;
    }

    function mergePrefs(raw) {
        const merged = clone(DEFAULT_PREFS);
        if (!raw || typeof raw !== 'object') return merged;
        if (raw.source === 'offline' || raw.source === 'online') merged.source = raw.source;
        const sizeNum = Number(raw.size);
        if (Number.isFinite(sizeNum) && sizeNum >= 16 && sizeNum <= 2048) merged.size = Math.round(sizeNum);
        const strokeNum = Number(raw.strokeWidth);
        if (Number.isFinite(strokeNum) && strokeNum >= 0.5 && strokeNum <= 64) merged.strokeWidth = strokeNum;
        if (typeof raw.color === 'string') merged.color = normalizeColor(raw.color);
        if (typeof raw.addTrimPaths === 'boolean') merged.addTrimPaths = raw.addTrimPaths;
        if (typeof raw.insertAtCti === 'boolean') merged.insertAtCti = raw.insertAtCti;
        if (Array.isArray(raw.favorites)) {
            merged.favorites = raw.favorites.map(normalizeFavItem).filter(Boolean);
        }
        if (Array.isArray(raw.recent)) {
            merged.recent = raw.recent.map(normalizeFavItem).filter(Boolean).slice(0, MAX_RECENT);
        }
        return merged;
    }

    function loadPrefs() {
        const storage = root.ArkaGraphStorageHelper;
        if (!storage || typeof storage.read !== 'function') {
            return clone(DEFAULT_PREFS);
        }
        return mergePrefs(storage.read(['icons'], DEFAULT_PREFS));
    }

    function savePrefs(patch) {
        const current = loadPrefs();
        const next = mergePrefs(Object.assign({}, current, patch || {}));
        const storage = root.ArkaGraphStorageHelper;
        if (storage && typeof storage.write === 'function') {
            storage.write(['icons'], next);
        }
        return next;
    }

    function buildOfflineList(pack) {
        const iconsObj = (pack && pack.icons) || {};
        const defaultW = Number(pack && pack.width) > 0 ? Number(pack.width) : 24;
        const defaultH = Number(pack && pack.height) > 0 ? Number(pack.height) : 24;
        const aliasTermsByIcon = {};
        if (pack && pack.aliases && typeof pack.aliases === 'object') {
            Object.keys(pack.aliases).forEach(function (aliasName) {
                const targetName = pack.aliases[aliasName];
                if (!targetName) return;
                if (!aliasTermsByIcon[targetName]) aliasTermsByIcon[targetName] = [];
                aliasTermsByIcon[targetName].push(aliasName.replace(/-/g, ' '));
            });
        }
        const catTermsByIcon = {};
        if (pack && pack.categories && typeof pack.categories === 'object') {
            Object.keys(pack.categories).forEach(function (cat) {
                const list = pack.categories[cat];
                if (!Array.isArray(list)) return;
                list.forEach(function (name) {
                    if (!catTermsByIcon[name]) catTermsByIcon[name] = [];
                    catTermsByIcon[name].push(cat);
                });
            });
        }

        const keys = Object.keys(iconsObj);
        const list = [];
        for (let i = 0; i < keys.length; i++) {
            const name = keys[i];
            const entry = iconsObj[name];
            if (!entry || typeof entry.body !== 'string') continue;
            const aliases = aliasTermsByIcon[name] ? (' ' + aliasTermsByIcon[name].join(' ')) : '';
            const cats = classifyIconName(name, catTermsByIcon[name]);
            const hay = (name.replace(/-/g, ' ') + ' ' + name + aliases + ' ' + cats.join(' ')).toLowerCase();
            list.push({
                id: 'lucide:' + name,
                prefix: 'lucide',
                name: name,
                body: entry.body,
                width: Number(entry.width) > 0 ? Number(entry.width) : defaultW,
                height: Number(entry.height) > 0 ? Number(entry.height) : defaultH,
                style: detectIconStyle(entry.body),
                categories: cats,
                searchText: hay
            });
        }
        return list;
    }

    function resolveOfflinePackCandidates() {
        const node = getNodeModules();
        if (!node) return [];
        const candidates = [];
        const extRoot = getExtensionRoot();
        if (extRoot) {
            candidates.push(node.path.join(extRoot, 'src', 'assets', 'icons', 'lucide.json'));
            candidates.push(node.path.join(extRoot, 'dist', 'assets', 'icons', 'lucide.json'));
            candidates.push(node.path.join(extRoot, 'assets', 'icons', 'lucide.json'));
        }
        if (typeof root.__dirname === 'string' && root.__dirname) {
            candidates.push(node.path.join(root.__dirname, 'assets', 'icons', 'lucide.json'));
            candidates.push(node.path.join(root.__dirname, '..', 'src', 'assets', 'icons', 'lucide.json'));
        }
        candidates.push(node.path.resolve('src', 'assets', 'icons', 'lucide.json'));
        candidates.push(node.path.resolve('dist', 'assets', 'icons', 'lucide.json'));
        return candidates;
    }

    async function loadOfflinePack() {
        if (offlineListCache) {
            return offlineListCache;
        }
        const node = getNodeModules();
        if (node) {
            const candidates = resolveOfflinePackCandidates();
            for (let i = 0; i < candidates.length; i++) {
                try {
                    if (node.fs.existsSync(candidates[i])) {
                        const raw = node.fs.readFileSync(candidates[i], 'utf8');
                        offlinePackCache = JSON.parse(raw);
                        offlineListCache = buildOfflineList(offlinePackCache);
                        return offlineListCache;
                    }
                } catch (eRead) {}
            }
        }
        if (typeof root.fetch === 'function') {
            try {
                const res = await root.fetch('assets/icons/lucide.json');
                if (res && res.ok) {
                    offlinePackCache = await res.json();
                    offlineListCache = buildOfflineList(offlinePackCache);
                    return offlineListCache;
                }
            } catch (eFetch) {}
        }
        offlineListCache = [];
        return offlineListCache;
    }

    function getOfflineCategories() {
        return OFFLINE_CATEGORIES.slice();
    }

    function getOfflineById(fullId) {
        if (!offlineListCache) return null;
        for (let i = 0; i < offlineListCache.length; i++) {
            if (offlineListCache[i].id === fullId) return offlineListCache[i];
        }
        return null;
    }

    function readDiskJson(fileName, fallback) {
        const node = getNodeModules();
        const dir = getCacheDir();
        if (!node || !dir) return clone(fallback);
        const filePath = node.path.join(dir, fileName);
        try {
            if (!node.fs.existsSync(filePath)) return clone(fallback);
            const raw = node.fs.readFileSync(filePath, 'utf8');
            return raw ? JSON.parse(raw) : clone(fallback);
        } catch (e) {
            return clone(fallback);
        }
    }

    function writeDiskJson(fileName, payload) {
        const node = getNodeModules();
        const dir = getCacheDir();
        if (!node || !dir) return false;
        try {
            ensureDir(node.fs, node.path, dir);
            const filePath = node.path.join(dir, fileName);
            node.fs.writeFileSync(filePath, JSON.stringify(payload), 'utf8');
            return true;
        } catch (e) {
            return false;
        }
    }

    function loadDiskIconCache() {
        if (!diskIconCache) {
            const loaded = readDiskJson('icons-cache.json', {});
            diskIconCache = (loaded && typeof loaded === 'object') ? loaded : {};
        }
        return diskIconCache;
    }

    function loadDiskSearchCache() {
        if (!diskSearchCache) {
            const loaded = readDiskJson('search-cache.json', {});
            diskSearchCache = (loaded && typeof loaded === 'object') ? loaded : {};
        }
        return diskSearchCache;
    }

    function getCachedIcon(fullId) {
        const off = getOfflineById(fullId);
        if (off) return off;
        const map = loadDiskIconCache();
        return map[fullId] || null;
    }

    function cacheIcons(list) {
        if (!Array.isArray(list) || !list.length) return;
        const map = loadDiskIconCache();
        let changed = false;
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (!item || !item.id || !item.body) continue;
            map[item.id] = {
                id: item.id,
                prefix: item.prefix,
                name: item.name,
                body: item.body,
                width: Number(item.width) > 0 ? Number(item.width) : 24,
                height: Number(item.height) > 0 ? Number(item.height) : 24,
                style: item.style || detectIconStyle(item.body),
                cachedAt: Date.now()
            };
            changed = true;
        }
        if (changed) {
            const keys = Object.keys(map);
            if (keys.length > MAX_ICON_CACHE) {
                keys.sort(function (a, b) {
                    return (map[a].cachedAt || 0) - (map[b].cachedAt || 0);
                });
                const dropCount = keys.length - MAX_ICON_CACHE;
                for (let k = 0; k < dropCount; k++) {
                    delete map[keys[k]];
                }
            }
            writeDiskJson('icons-cache.json', map);
        }
    }

    function getCachedSearch(cacheKey) {
        const cache = loadDiskSearchCache();
        return cache[cacheKey] || null;
    }

    function cacheSearch(cacheKey, iconIds) {
        if (!cacheKey || !Array.isArray(iconIds)) return;
        const cache = loadDiskSearchCache();
        cache[cacheKey] = {
            ids: iconIds.slice(0, 64),
            updatedAt: Date.now()
        };
        const keys = Object.keys(cache);
        if (keys.length > MAX_SEARCH_CACHE) {
            keys.sort(function (a, b) {
                return (cache[a].updatedAt || 0) - (cache[b].updatedAt || 0);
            });
            const removeCount = keys.length - MAX_SEARCH_CACHE;
            for (let i = 0; i < removeCount; i++) {
                delete cache[keys[i]];
            }
        }
        writeDiskJson('search-cache.json', cache);
    }

    function getAllCachedIconsList() {
        const map = loadDiskIconCache();
        return Object.keys(map).map(function (k) {
            const item = map[k];
            if (item && !item.style && item.body) item.style = detectIconStyle(item.body);
            return item;
        }).sort(function (a, b) {
            return (b.cachedAt || 0) - (a.cachedAt || 0);
        });
    }

    function isFavorite(fullId, prefs) {
        const active = prefs || loadPrefs();
        return (active.favorites || []).some(function (f) { return f.id === fullId; });
    }

    function toggleFavorite(iconObj) {
        if (!iconObj || !iconObj.id) return loadPrefs();
        const prefs = loadPrefs();
        const favs = (prefs.favorites || []).slice();
        const idx = favs.findIndex(function (f) { return f.id === iconObj.id; });
        if (idx !== -1) {
            favs.splice(idx, 1);
        } else {
            const rec = {
                id: iconObj.id,
                prefix: iconObj.prefix,
                name: iconObj.name
            };
            if (iconObj.prefix !== 'lucide' && iconObj.body) {
                rec.body = iconObj.body;
                rec.width = iconObj.width;
                rec.height = iconObj.height;
                cacheIcons([iconObj]);
            }
            favs.unshift(rec);
        }
        return savePrefs({ favorites: favs });
    }

    function recordRecent(iconObj) {
        if (!iconObj || !iconObj.id) return loadPrefs();
        const prefs = loadPrefs();
        const list = (prefs.recent || []).filter(function (r) { return r.id !== iconObj.id; });
        const rec = {
            id: iconObj.id,
            prefix: iconObj.prefix,
            name: iconObj.name
        };
        if (iconObj.prefix !== 'lucide' && iconObj.body) {
            rec.body = iconObj.body;
            rec.width = iconObj.width;
            rec.height = iconObj.height;
            cacheIcons([iconObj]);
        }
        list.unshift(rec);
        return savePrefs({ recent: list.slice(0, MAX_RECENT) });
    }

    function resolveIconList(entries) {
        const out = [];
        for (let i = 0; i < (entries || []).length; i++) {
            const e = entries[i];
            if (!e || !e.id) continue;
            if (e.body) {
                out.push(e);
            } else {
                const hit = getCachedIcon(e.id);
                if (hit) out.push(hit);
            }
        }
        return out;
    }

    root.ArkaGraphIconStore = {
        DEFAULT_PREFS: clone(DEFAULT_PREFS),
        OFFLINE_CATEGORIES: OFFLINE_CATEGORIES.slice(),
        detectIconStyle: detectIconStyle,
        loadPrefs: loadPrefs,
        savePrefs: savePrefs,
        normalizeColor: normalizeColor,
        loadOfflinePack: loadOfflinePack,
        getOfflineCategories: getOfflineCategories,
        getOfflineById: getOfflineById,
        getCachedIcon: getCachedIcon,
        cacheIcons: cacheIcons,
        getCachedSearch: getCachedSearch,
        cacheSearch: cacheSearch,
        getAllCachedIconsList: getAllCachedIconsList,
        isFavorite: isFavorite,
        toggleFavorite: toggleFavorite,
        recordRecent: recordRecent,
        resolveIconList: resolveIconList,
        getCacheDir: getCacheDir
    };
})(typeof window !== 'undefined' ? window : globalThis);
