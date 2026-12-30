(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    const sfxState = {
        initialized: false,
        loadedOnce: false,
        source: 'local',
        category: 'all',
        search: '',
        loading: false,
        offlineNotice: false,
        rateLimited: false,
        fallbackNotice: false,
        apiError: '',
        localItems: [],
        localCategories: [],
        localSourceKind: 'none',
        activeLocalRoot: '',
        groupScope: 'all',
        packScope: 'all',
        expandedDirs: {},
        confirmRemove: null,
        availablePacks: [],
        catalogLoaded: false,
        packInstalling: false,
        installingPackId: '',
        packProgressText: '',
        packError: '',
        cachedItems: [],
        onlinePool: [],
        onlineByTag: {},
        onlineItems: [],
        items: [],
        playingId: '',
        playProgress: 0,
        importingId: '',
        searchTimer: null,
        onlineReqSeq: 0
    };

    function getModules() {
        return {
            store: root.ArkaGraphSfxStore,
            api: root.ArkaGraphSfxApi,
            player: root.ArkaGraphSfxPlayer,
            ui: root.ArkaGraphSfxRender
        };
    }

    function getContainer() {
        return (AG.dom && AG.dom.vaultSfxPane) || document.getElementById('vault-pane-sfx');
    }

    function collectLocalCategories(items) {
        const seen = {};
        const out = [];
        for (let i = 0; i < items.length; i++) {
            const cat = items[i].category || 'General';
            if (!seen[cat]) {
                seen[cat] = true;
                out.push(cat);
            }
        }
        out.sort(function (a, b) {
            if (a === 'General') return -1;
            if (b === 'General') return 1;
            return a.localeCompare(b);
        });
        return out;
    }

    function filterText(list, qStr) {
        const q = String(qStr || '').trim().toLowerCase();
        if (!q) return list;
        const tokens = q.split(/\s+/).filter(Boolean);
        return list.filter(function (item) {
            const hay = (item.name + ' ' + item.category + ' ' + item.ext + ' ' + (item.creator || '')).toLowerCase();
            for (let i = 0; i < tokens.length; i++) {
                if (hay.indexOf(tokens[i]) === -1) return false;
            }
            return true;
        });
    }

    function mergeIntoOnlinePool(newItems, tagLabel) {
        if (!Array.isArray(newItems) || newItems.length === 0) return;
        const seen = {};
        const merged = [];
        for (let i = 0; i < newItems.length; i++) {
            const it = newItems[i];
            if (!it || !it.id || seen[it.id]) continue;
            seen[it.id] = true;
            merged.push(it);
        }
        for (let j = 0; j < sfxState.onlinePool.length; j++) {
            const prev = sfxState.onlinePool[j];
            if (!prev || !prev.id || seen[prev.id]) continue;
            seen[prev.id] = true;
            merged.push(prev);
        }
        sfxState.onlinePool = merged;
        if (tagLabel) {
            sfxState.onlineByTag[tagLabel] = newItems.slice();
        }
    }

    function seedOnlinePoolFromDisk(m) {
        if (!m.api || typeof m.api.loadSavedOnlinePool !== 'function' || !m.store) return;
        if (sfxState.onlinePool.length > 0) return;
        const saved = m.api.loadSavedOnlinePool(m.store.getCacheDir());
        if (saved.length > 0) {
            sfxState.onlinePool = saved;
            for (let i = 0; i < saved.length; i++) {
                const cat = saved[i].category;
                if (cat && cat !== 'CC0') {
                    if (!sfxState.onlineByTag[cat]) sfxState.onlineByTag[cat] = [];
                    sfxState.onlineByTag[cat].push(saved[i]);
                }
            }
        }
    }

    function getLocalScopedItems() {
        const list = sfxState.localItems || [];
        const gScope = sfxState.groupScope || 'all';
        const pScope = sfxState.packScope || 'all';
        return list.filter(function (it) {
            if (gScope !== 'all' && it.sfxGroup !== gScope) return false;
            if (pScope !== 'all') {
                const topKey = (it.sfxGroup || 'arkasfx') + ':' + ((it.folderParts && it.folderParts[0]) || 'General');
                if (topKey !== pScope) return false;
            }
            return true;
        });
    }

    function computeCounts(prefs) {
        const m = getModules();
        const cached = m.store ? m.store.scanCachedSfx() : [];
        sfxState.cachedItems = cached;
        const scopedLocal = sfxState.source === 'local' ? getLocalScopedItems() : [];
        let arkasfxCount = 0;
        let customLocalCount = 0;
        if (sfxState.source === 'local') {
            for (let j = 0; j < sfxState.localItems.length; j++) {
                if (sfxState.localItems[j].sfxGroup === 'local') customLocalCount++;
                else arkasfxCount++;
            }
        }

        const out = {
            all: sfxState.source === 'local' ? scopedLocal.length : sfxState.onlinePool.length,
            arkasfxCount: arkasfxCount,
            customLocalCount: customLocalCount,
            fav: (prefs.favorites || []).length,
            recent: (prefs.recent || []).length,
            cached: cached.length,
            byCategory: {},
            byOnlineTag: {}
        };
        if (sfxState.source === 'local') {
            for (let i = 0; i < scopedLocal.length; i++) {
                const c = scopedLocal[i].category || 'General';
                out.byCategory[c] = (out.byCategory[c] || 0) + 1;
            }
        } else {
            Object.keys(sfxState.onlineByTag).forEach(function (tag) {
                if (Array.isArray(sfxState.onlineByTag[tag]) && sfxState.onlineByTag[tag].length > 0) {
                    out.byOnlineTag[tag] = sfxState.onlineByTag[tag].length;
                }
            });
        }
        return out;
    }

    function annotatePacks(m, list) {
        const src = Array.isArray(list) && list.length > 0
            ? list
            : (m.store && m.store.SFX_PACK_CONFIG ? [m.store.SFX_PACK_CONFIG] : []);
        return src.map(function (p) {
            const installed = (m.store && typeof m.store.isPackInstalled === 'function')
                ? m.store.isPackInstalled(p.folderName)
                : false;
            return Object.assign({}, p, { installed: installed });
        });
    }

    function toggleTabDot(selector, show, titleText) {
        if (typeof document === 'undefined') return;
        const btn = document.querySelector(selector);
        if (!btn) return;
        let dot = btn.querySelector('.ag-sfx-notif-dot');
        if (show) {
            if (!dot) {
                dot = document.createElement('span');
                dot.className = 'ag-sfx-notif-dot';
                dot.setAttribute('aria-hidden', 'true');
                btn.appendChild(dot);
            }
            if (titleText) dot.title = titleText;
        } else if (dot && dot.parentNode) {
            dot.parentNode.removeChild(dot);
        }
    }

    function syncPackNotifUI(m, prefsOverride) {
        if (!m || !m.store || typeof m.store.detectNewPacks !== 'function') return;
        const prefs = prefsOverride || m.store.loadPrefs();
        const newPacks = m.store.detectNewPacks(sfxState.availablePacks, prefs.seenPackIds);
        sfxState.newPackCount = newPacks.length;
        sfxState.newPackNames = newPacks.map(function (p) {
            return p.shortName || p.name || p.id;
        });
        const tip = newPacks.length > 0
            ? ('New SFX pack available: ' + sfxState.newPackNames.join(', '))
            : '';
        toggleTabDot('#main-view-tabs .main-view-tab[data-view="vault"]', newPacks.length > 0, tip);
        toggleTabDot('#vault-hub-tabs .seg-btn[data-vault-hub="sfx"]', newPacks.length > 0, tip);
    }

    function markPacksSeen(m) {
        if (!m || !m.store) return;
        const prefs = m.store.loadPrefs();
        const merged = {};
        (prefs.seenPackIds || []).forEach(function (id) { if (id) merged[id] = true; });
        (sfxState.availablePacks || []).forEach(function (p) { if (p && p.id) merged[p.id] = true; });
        const nextSeen = Object.keys(merged);
        const saved = m.store.savePrefs({ seenPackIds: nextSeen });
        syncPackNotifUI(m, saved);
    }

    async function refreshPackCatalog(opts) {
        const m = getModules();
        if (!m.store || !m.api || typeof m.api.fetchPackCatalog !== 'function') return;
        const cfg = m.store.SFX_PACK_CONFIG;
        if (!cfg) return;
        const fallback = [cfg];
        const prevKey = JSON.stringify(sfxState.availablePacks.map(function (p) { return p.id + ':' + !!p.installed; }));
        const list = await m.api.fetchPackCatalog(cfg.manifestUrl, fallback);
        sfxState.availablePacks = annotatePacks(m, list);
        sfxState.catalogLoaded = true;
        const prevNewCount = sfxState.newPackCount || 0;
        syncPackNotifUI(m);
        const nextKey = JSON.stringify(sfxState.availablePacks.map(function (p) { return p.id + ':' + !!p.installed; }));
        if ((prevKey !== nextKey || prevNewCount !== sfxState.newPackCount) && sfxState.source === 'local' && !(opts && opts.silent)) {
            renderView();
        }
        if (opts && opts.notifyStatus && sfxState.newPackCount > 0 && sfxState.newPackCount > prevNewCount && typeof AG.setStatus === 'function') {
            AG.setStatus('NEW SFX PACK: ' + sfxState.newPackNames.join(', ').toUpperCase(), 'ok');
        }
    }

    function renderView() {
        const m = getModules();
        const container = getContainer();
        if (!container || !m.store || !m.ui) return;
        const prefs = m.store.loadPrefs();
        sfxState.availablePacks = annotatePacks(m, sfxState.availablePacks);
        const counts = computeCounts(prefs);
        m.ui.render(container, sfxState, prefs, counts, sfxState.localCategories, handlers);
    }

    function scanLocal(prefs) {
        const m = getModules();
        if (!m.store) return;
        const active = prefs || m.store.loadPrefs();
        if (active.directoryCleared) {
            sfxState.localItems = [];
            sfxState.localSourceKind = 'none';
            sfxState.activeLocalRoot = '';
            sfxState.localCategories = [];
            sfxState.loadedOnce = true;
            return;
        }
        const packsRoot = typeof m.store.getPacksRootDir === 'function'
            ? m.store.getPacksRootDir()
            : (typeof m.store.getDefaultPackInstallDir === 'function' ? m.store.getDefaultPackInstallDir() : '');
        const normFolder = function (p) { return String(p || '').replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase(); };

        const arkasfxItems = [];
        if (packsRoot) {
            const packScanned = m.store.scanLocalSfx(packsRoot);
            for (let i = 0; i < packScanned.length; i++) {
                const it = packScanned[i];
                const fp = it.folderPath || 'General';
                arkasfxItems.push(Object.assign({}, it, {
                    sfxGroup: 'arkasfx',
                    sfxGroupLabel: 'ArkaSFX',
                    folderKey: 'arkasfx:' + fp
                }));
            }
        }

        const customItems = [];
        const folderList = Array.isArray(active.localFolders) && active.localFolders.length > 0
            ? active.localFolders
            : (active.localFolder ? [active.localFolder] : []);
        for (let f = 0; f < folderList.length; f++) {
            const dirPath = folderList[f];
            if (!dirPath) continue;
            if (packsRoot && normFolder(dirPath) === normFolder(packsRoot)) {
                if (typeof m.store.removeLocalFolder === 'function') m.store.removeLocalFolder(dirPath);
                continue;
            }
            const baseName = dirPath.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || dirPath;
            const scanned = m.store.scanLocalSfx(dirPath);
            for (let k = 0; k < scanned.length; k++) {
                const cit = scanned[k];
                const rawParts = Array.isArray(cit.folderParts) ? cit.folderParts.slice() : [];
                const mergedParts = rawParts.length === 0
                    ? [baseName]
                    : (rawParts[0] === baseName ? rawParts : [baseName].concat(rawParts));
                const relPath = mergedParts.join('/');
                customItems.push(Object.assign({}, cit, {
                    sfxGroup: 'local',
                    sfxGroupLabel: 'Local',
                    customRootPath: dirPath,
                    customRootName: baseName,
                    folderParts: mergedParts,
                    folderPath: relPath,
                    folderKey: 'local:' + relPath
                }));
            }
        }

        const combined = arkasfxItems.concat(customItems);
        if (combined.length > 0) {
            sfxState.localItems = combined;
            sfxState.localSourceKind = (arkasfxItems.length > 0 && customItems.length > 0)
                ? 'mixed'
                : (arkasfxItems.length > 0 ? 'pack' : 'custom');
            sfxState.activeLocalRoot = packsRoot || '';
            sfxState.localCategories = collectLocalCategories(combined);
            sfxState.loadedOnce = true;
            return;
        }

        const starterDir = typeof m.store.getStarterPackDir === 'function' ? m.store.getStarterPackDir() : '';
        if (starterDir) {
            const starterItems = m.store.scanLocalSfx(starterDir).map(function (it) {
                const fp = it.folderPath || 'General';
                return Object.assign({}, it, {
                    sfxGroup: 'arkasfx',
                    sfxGroupLabel: 'ArkaSFX',
                    folderKey: 'arkasfx:' + fp
                });
            });
            if (starterItems.length > 0) {
                sfxState.localItems = starterItems;
                sfxState.localSourceKind = 'starter';
                sfxState.activeLocalRoot = starterDir;
                sfxState.localCategories = collectLocalCategories(starterItems);
                sfxState.loadedOnce = true;
                return;
            }
        }
        sfxState.localItems = [];
        sfxState.localSourceKind = 'none';
        sfxState.activeLocalRoot = '';
        sfxState.localCategories = [];
        sfxState.loadedOnce = true;
    }

    async function computeItems() {
        const m = getModules();
        if (!m.store) return;
        const prefs = m.store.loadPrefs();
        sfxState.offlineNotice = false;
        sfxState.rateLimited = false;
        sfxState.fallbackNotice = false;
        sfxState.apiError = '';

        if (sfxState.category && sfxState.category.indexOf('custom:') === 0) {
            const catName = sfxState.category.slice(7);
            const customList = (AG.customCats && typeof AG.customCats.getCustomItems === 'function')
                ? AG.customCats.getCustomItems('sfx', catName)
                : [];
            sfxState.items = filterText(customList, sfxState.search);
            renderView();
            return;
        }

        if (sfxState.category === 'fav') {
            sfxState.items = filterText(prefs.favorites || [], sfxState.search);
            renderView();
            return;
        }
        if (sfxState.category === 'recent') {
            sfxState.items = filterText(prefs.recent || [], sfxState.search);
            renderView();
            return;
        }
        if (sfxState.category === 'cached') {
            sfxState.cachedItems = m.store.scanCachedSfx();
            sfxState.items = filterText(sfxState.cachedItems, sfxState.search);
            renderView();
            return;
        }

        if (sfxState.source === 'local') {
            if (!sfxState.loadedOnce) {
                scanLocal(prefs);
            }
            let base = getLocalScopedItems();
            if (sfxState.category.indexOf('dir:') === 0) {
                const dirTarget = sfxState.category.slice(4);
                base = base.filter(function (it) {
                    const fk = it.folderKey || ((it.sfxGroup || 'arkasfx') + ':' + (it.folderPath || it.category || 'General'));
                    return fk === dirTarget || fk.indexOf(dirTarget + '/') === 0;
                });
            } else if (sfxState.category !== 'all') {
                const target = sfxState.category;
                base = base.filter(function (it) { return it.category === target; });
            }
            sfxState.items = filterText(base, sfxState.search);
            renderView();
            return;
        }

        seedOnlinePoolFromDisk(m);
        const isTagView = sfxState.category.indexOf('tag:') === 0;
        const activeTag = isTagView ? sfxState.category.slice(4) : '';
        const typedSearch = String(sfxState.search || '').trim();

        if (!isTagView && !typedSearch) {
            sfxState.onlineItems = sfxState.onlinePool;
            sfxState.items = sfxState.onlinePool;
            sfxState.loading = false;
            renderView();
            return;
        }

        if (!isTagView && typedSearch && sfxState.category === 'all' && sfxState.onlinePool.length > 0 && !sfxState.forceOnlineQuery) {
            const localMatches = filterText(sfxState.onlinePool, typedSearch);
            if (localMatches.length > 0) {
                sfxState.items = localMatches;
                sfxState.loading = false;
                renderView();
                return;
            }
        }
        sfxState.forceOnlineQuery = false;

        const queryText = isTagView ? activeTag : typedSearch;
        const seq = ++sfxState.onlineReqSeq;
        sfxState.loading = true;
        renderView();
        const res = m.api
            ? await m.api.searchOpenverse(queryText, isTagView ? activeTag : 'CC0', m.store)
            : { ok: false, offline: true, items: [] };
        if (seq !== sfxState.onlineReqSeq) return;
        sfxState.loading = false;
        sfxState.offlineNotice = !!res.offline;
        sfxState.rateLimited = !!res.rateLimited;
        sfxState.fallbackNotice = !!res.fallbackUsed;
        sfxState.apiError = (!res.ok && !res.offline && !res.rateLimited && res.error) ? String(res.error) : '';
        const fetched = Array.isArray(res.items) ? res.items : [];
        if (fetched.length > 0) {
            mergeIntoOnlinePool(fetched, isTagView ? activeTag : '');
        }
        sfxState.onlineItems = fetched;
        sfxState.items = isTagView && typedSearch ? filterText(fetched, typedSearch) : fetched;
        renderView();
    }

    function stopPlayback() {
        const m = getModules();
        if (m.player) m.player.stop();
        sfxState.playingId = '';
        sfxState.playProgress = 0;
        if (m.ui) m.ui.updatePlaybackProgress(getContainer(), '', 0);
    }

    async function onEnterView() {
        const m = getModules();
        if (!m.store) return;
        const prefs = m.store.loadPrefs();
        sfxState.source = prefs.source || 'local';
        if (m.player) {
            m.player.setVolume(prefs.volume);
            m.player.setListener(function (info) {
                sfxState.playingId = info.activeId;
                sfxState.playProgress = info.progress;
                if (m.ui) m.ui.updatePlaybackProgress(getContainer(), info.activeId, info.progress);
            });
        }
        if (!sfxState.loadedOnce) {
            scanLocal(prefs);
        }
        await computeItems();
        if (!sfxState.catalogLoaded) {
            refreshPackCatalog();
        }
    }

    async function importSfx(item) {
        const m = getModules();
        if (!item || !m.store || sfxState.importingId) return;
        const prefs = m.store.loadPrefs();
        let resolvedPath = item.filePath || '';

        const hasLocalFile = !!(resolvedPath && (!m.store.fileExistsNonEmpty || m.store.fileExistsNonEmpty(resolvedPath)));
        if (!hasLocalFile) {
            if (!item.previewUrl) {
                if (typeof AG.setStatus === 'function') AG.setStatus('AUDIO FILE MISSING ON DISK', 'err');
                return;
            }
            const cacheDir = m.store.getCacheDir();
            sfxState.importingId = item.id;
            renderView();
            if (typeof AG.setStatus === 'function') AG.setStatus('CACHING AUDIO...', '');
            try {
                resolvedPath = m.api ? await m.api.downloadToCache(Object.assign({}, item, { filePath: '' }), cacheDir, m.store) : '';
            } catch (errDl) {
                sfxState.importingId = '';
                renderView();
                if (typeof AG.setStatus === 'function') {
                    AG.setStatus(('DOWNLOAD ERROR: ' + (errDl.message || errDl)).toUpperCase(), 'err');
                }
                return;
            }
        }

        if (!resolvedPath) {
            sfxState.importingId = '';
            renderView();
            if (typeof AG.setStatus === 'function') AG.setStatus('AUDIO FILE MISSING', 'err');
            return;
        }

        const cachedItem = Object.assign({}, item, { filePath: resolvedPath });
        m.store.recordRecent(cachedItem);

        const payload = {
            filePath: resolvedPath.replace(/\\/g, '/'),
            displayName: item.name,
            dropMode: prefs.dropMode || 'cti',
            consolidateFootage: prefs.consolidateFootage !== false
        };

        if (!AG.csInterface) {
            sfxState.importingId = '';
            renderView();
            if (typeof AG.setStatus === 'function') {
                AG.setStatus('PREVIEW: SFX "' + item.name.toUpperCase() + '" (' + payload.dropMode.toUpperCase() + ') \u2713', 'ok');
            }
            return;
        }

        if (typeof AG.setStatus === 'function') AG.setStatus('IMPORTING SFX...', '');
        try {
            const raw = await AG.host.importSfxAudio(payload);
            const res = JSON.parse(raw);
            if (res && res.ok) {
                const countNote = res.count > 1 ? (' (' + res.count + ' LAYERS)') : '';
                if (typeof AG.setStatus === 'function') {
                    AG.setStatus('SFX IMPORTED' + countNote + ' \u2713', 'ok');
                }
            } else if (typeof AG.setStatus === 'function') {
                AG.setStatus((res && res.error ? res.error : 'SFX IMPORT FAILED').toUpperCase(), 'err');
            }
        } catch (errHost) {
            if (typeof AG.setStatus === 'function') {
                AG.setStatus(('SFX ERROR: ' + (errHost.message || errHost)).toUpperCase(), 'err');
            }
        } finally {
            sfxState.importingId = '';
            renderView();
        }
    }

    const handlers = {
        onSearchInput: function (val) {
            sfxState.search = val;
            if (sfxState.category.indexOf('tag:') === 0 && String(val || '').trim()) {
                sfxState.category = 'all';
            }
            sfxState.forceOnlineQuery = true;
            if (sfxState.searchTimer) clearTimeout(sfxState.searchTimer);
            const delay = sfxState.source === 'online' ? 320 : 80;
            sfxState.searchTimer = setTimeout(function () {
                sfxState.searchTimer = null;
                computeItems();
            }, delay);
        },
        onSourceChange: function (src) {
            const nextSrc = src === 'online' ? 'online' : 'local';
            if (sfxState.source === nextSrc) return;
            stopPlayback();
            sfxState.source = nextSrc;
            sfxState.category = 'all';
            sfxState.forceOnlineQuery = false;
            sfxState.onlineReqSeq++;
            const m = getModules();
            if (m.store) m.store.savePrefs({ source: nextSrc });
            computeItems();
        },
        onCategoryChange: function (cat) {
            sfxState.category = cat || 'all';
            sfxState.forceOnlineQuery = false;
            computeItems();
        },
        onGroupScopeChange: function (groupKey) {
            sfxState.groupScope = groupKey || 'all';
            sfxState.packScope = 'all';
            if (sfxState.category && sfxState.category.indexOf('dir:') === 0) {
                sfxState.category = 'all';
            }
            computeItems();
        },
        onPackScopeChange: function (scopeKey) {
            sfxState.packScope = scopeKey || 'all';
            if (scopeKey && scopeKey.indexOf('arkasfx:') === 0) {
                sfxState.groupScope = 'arkasfx';
            } else if (scopeKey && scopeKey.indexOf('local:') === 0) {
                sfxState.groupScope = 'local';
            }
            if (sfxState.category && sfxState.category.indexOf('dir:') === 0) {
                sfxState.category = 'all';
            }
            computeItems();
        },
        onOnlineQuickTag: function (tag) {
            sfxState.category = 'tag:' + tag;
            sfxState.forceOnlineQuery = false;
            computeItems();
        },
        onResetFilters: function () {
            sfxState.search = '';
            sfxState.category = 'all';
            const searchEl = document.getElementById('sfx-search-input');
            if (searchEl) searchEl.value = '';
            computeItems();
        },
        onDropModeChange: function (mode) {
            const next = (mode === 'markers' || mode === 'project') ? mode : 'cti';
            const m = getModules();
            if (m.store) m.store.savePrefs({ dropMode: next });
            renderView();
        },
        onToggleConsolidate: function (checked) {
            const m = getModules();
            if (m.store) m.store.savePrefs({ consolidateFootage: checked });
        },
        onVolumeChange: function (vol) {
            const m = getModules();
            if (m.player) m.player.setVolume(vol);
            if (m.store) m.store.savePrefs({ volume: vol });
            const slider = document.getElementById('sfx-vol-slider');
            if (slider) slider.style.setProperty('--slider-pct', Math.round(vol * 100) + '%');
        },
        onPickLocalFolder: async function () {
            const m = getModules();
            if (!m.store) return;
            const prefs = m.store.loadPrefs();
            const picked = await m.store.pickSfxFolder(prefs.localFolder, AG.host && AG.host.selectVaultFolder);
            if (picked) {
                const updated = typeof m.store.addLocalFolder === 'function'
                    ? m.store.addLocalFolder(picked)
                    : m.store.savePrefs({ localFolder: picked, localFolders: [picked], directoryCleared: false });
                sfxState.category = 'all';
                sfxState.groupScope = 'local';
                sfxState.packScope = 'all';
                sfxState.confirmRemove = null;
                scanLocal(updated);
                await computeItems();
                if (typeof AG.setStatus === 'function') AG.setStatus('LOCAL SFX FOLDER ADDED \u2713', 'ok');
            }
        },
        onToggleDirExpand: function (dirKey, forceState) {
            if (!dirKey) return;
            const cur = sfxState.expandedDirs[dirKey] !== false;
            sfxState.expandedDirs[dirKey] = typeof forceState === 'boolean' ? forceState : !cur;
            renderView();
        },
        onResetDirectory: function () {
            const m = getModules();
            if (!m.store) return;
            async function doReset() {
                stopPlayback();
                m.store.savePrefs({ localFolder: '', localFolders: [], directoryCleared: true });
                sfxState.category = 'all';
                sfxState.groupScope = 'all';
                sfxState.packScope = 'all';
                sfxState.search = '';
                sfxState.confirmRemove = null;
                sfxState.localItems = [];
                sfxState.localCategories = [];
                sfxState.localSourceKind = 'none';
                sfxState.activeLocalRoot = '';
                sfxState.loadedOnce = true;
                const searchEl = document.getElementById('sfx-search-input');
                if (searchEl) searchEl.value = '';
                await computeItems();
                if (typeof AG.setStatus === 'function') AG.setStatus('SFX DIRECTORY RESET \u2713', 'ok');
            }
            if (typeof AG.confirmModal === 'function') {
                AG.confirmModal({
                    title: 'Reset SFX Directory?',
                    description: 'Clear active local SFX view & unlink added folders? Downloaded files in ArkaVault/SFX stay on disk unless deleted.',
                    confirmLabel: 'Reset Dir',
                    tone: 'danger',
                    onConfirm: doReset
                });
            } else {
                doReset();
            }
        },
        onDeleteAllDownloadedPacks: function () {
            const m = getModules();
            if (!m.store || typeof m.store.listInstalledPackDirs !== 'function') return;
            const dirs = m.store.listInstalledPackDirs();
            if (dirs.length === 0) return;
            async function doDeleteAll() {
                stopPlayback();
                const count = typeof m.store.removeAllPacksFromRoot === 'function'
                    ? m.store.removeAllPacksFromRoot()
                    : 0;
                const updated = m.store.savePrefs({ directoryCleared: false });
                sfxState.groupScope = 'arkasfx';
                sfxState.packScope = 'all';
                sfxState.category = 'all';
                sfxState.packScope = 'all';
                sfxState.confirmRemove = null;
                scanLocal(updated);
                await computeItems();
                if (typeof AG.setStatus === 'function') {
                    AG.setStatus('DELETED ' + count + ' PACK(S) FROM DISK \u2713', 'ok');
                }
            }
            if (typeof AG.confirmModal === 'function') {
                AG.confirmModal({
                    title: 'Delete Downloaded Packs?',
                    description: 'Permanently delete ' + dirs.length + ' downloaded pack folder(s) from ArkaVault/SFX on disk?',
                    confirmLabel: 'Delete All (' + dirs.length + ')',
                    tone: 'danger',
                    onConfirm: doDeleteAll
                });
            } else {
                doDeleteAll();
            }
        },
        onRequestRemoveFolder: function (optTarget) {
            const m = getModules();
            if (!m.store || sfxState.source !== 'local') return;
            let req = null;
            if (optTarget && optTarget.label) {
                req = {
                    label: optTarget.label,
                    targetPath: optTarget.fullPath || '',
                    isManagedPack: !!(optTarget.kind === 'pack' && optTarget.fullPath && m.store.isInsidePacksRoot && m.store.isInsidePacksRoot(optTarget.fullPath)),
                    kind: optTarget.kind || 'pack'
                };
            } else {
                const prefs = m.store.loadPrefs();
                const customFolders = Array.isArray(prefs.localFolders) ? prefs.localFolders : [];
                if (sfxState.groupScope === 'local' && customFolders.length > 0) {
                    const targetCustom = (sfxState.packScope && sfxState.packScope.indexOf('local:') === 0)
                        ? customFolders.find(function (f) { return f.replace(/[\\/]+$/, '').split(/[\\/]/).pop() === sfxState.packScope.slice(6); })
                        : customFolders[0];
                    if (targetCustom) {
                        const base = targetCustom.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || targetCustom;
                        req = {
                            label: base,
                            targetPath: targetCustom,
                            isManagedPack: false,
                            kind: 'custom'
                        };
                    }
                } else {
                    let selectedTop = '';
                    if (sfxState.category.indexOf('dir:arkasfx:') === 0) {
                        selectedTop = sfxState.category.slice(12).split('/')[0];
                    } else if (sfxState.category.indexOf('dir:local:') === 0) {
                        const baseSel = sfxState.category.slice(10).split('/')[0];
                        const matchDir = customFolders.find(function (f) { return f.replace(/[\\/]+$/, '').split(/[\\/]/).pop() === baseSel; });
                        if (matchDir) {
                            req = { label: baseSel, targetPath: matchDir, isManagedPack: false, kind: 'custom' };
                        }
                    } else if (sfxState.packScope && sfxState.packScope.indexOf('arkasfx:') === 0) {
                        selectedTop = sfxState.packScope.slice(8);
                    }
                    if (!req && selectedTop) {
                        const targetPath = m.store.getDefaultPackInstallDir(selectedTop);
                        if (targetPath && m.store.isInsidePacksRoot && m.store.isInsidePacksRoot(targetPath)) {
                            req = {
                                label: selectedTop,
                                targetPath: targetPath,
                                isManagedPack: true,
                                kind: 'pack'
                            };
                        }
                    }
                    if (!req && typeof m.store.listInstalledPackDirs === 'function' && m.store.listInstalledPackDirs().length > 0) {
                        handlers.onDeleteAllDownloadedPacks();
                        return;
                    }
                    if (!req && customFolders.length > 0) {
                        const base = customFolders[0].replace(/[\\/]+$/, '').split(/[\\/]/).pop() || customFolders[0];
                        req = { label: base, targetPath: customFolders[0], isManagedPack: false, kind: 'custom' };
                    }
                    if (!req && sfxState.localItems.length > 0) {
                        req = { label: 'Starter Samples', targetPath: '', isManagedPack: false, kind: 'starter' };
                    }
                }
            }
            if (!req) return;
            async function doRemove() {
                stopPlayback();
                let removedDisk = false;
                if (req.isManagedPack && req.targetPath && typeof m.store.removeSfxFolder === 'function') {
                    removedDisk = m.store.removeSfxFolder(req.targetPath);
                }
                if (req.kind === 'custom' && req.targetPath && typeof m.store.removeLocalFolder === 'function') {
                    m.store.removeLocalFolder(req.targetPath);
                } else if (req.kind === 'starter') {
                    m.store.savePrefs({ localFolder: '', directoryCleared: true });
                }
                sfxState.category = 'all';
                sfxState.packScope = 'all';
                if (req.kind === 'custom' && sfxState.groupScope === 'local') {
                    sfxState.groupScope = 'all';
                }
                sfxState.confirmRemove = null;
                scanLocal(m.store.loadPrefs());
                await computeItems();
                if (typeof AG.setStatus === 'function') {
                    AG.setStatus((removedDisk ? 'PACK DELETED FROM DISK' : 'FOLDER REMOVED') + ' \u2713', 'ok');
                }
            }
            if (typeof AG.confirmModal === 'function') {
                AG.confirmModal({
                    title: req.isManagedPack ? 'Delete Pack Folder?' : 'Remove Folder?',
                    description: req.isManagedPack
                        ? ('Permanently delete "' + req.label + '" and its audio files from ArkaVault/SFX?')
                        : ('Remove "' + req.label + '" from extension view? Original files on disk stay intact.'),
                    confirmLabel: req.isManagedPack ? 'Delete Folder' : 'Remove',
                    tone: 'danger',
                    onConfirm: doRemove
                });
            } else {
                doRemove();
            }
        },
        onCancelRemoveFolder: function () {
            sfxState.confirmRemove = null;
            renderView();
        },
        onConfirmRemoveFolder: async function () {
            sfxState.confirmRemove = null;
            renderView();
        },
        onFolderButtonClick: async function () {
            const m = getModules();
            if (!m.store) return;
            if (sfxState.source === 'online') {
                m.store.revealFolder(m.store.getCacheDir());
                return;
            }
            await handlers.onPickLocalFolder();
        },
        onRefresh: async function () {
            const m = getModules();
            if (!m.store) return;
            const prefs = m.store.loadPrefs();
            if (prefs.directoryCleared) {
                m.store.savePrefs({ directoryCleared: false });
            }
            scanLocal(m.store.loadPrefs());
            await computeItems();
            if (typeof AG.setStatus === 'function') AG.setStatus('SFX REFRESHED \u2713', 'ok');
        },
        onLoadInstalledPacks: async function () {
            const m = getModules();
            if (!m.store) return;
            const updated = m.store.savePrefs({ localFolder: '', directoryCleared: false });
            sfxState.packScope = 'all';
            sfxState.category = 'all';
            scanLocal(updated);
            await computeItems();
            if (typeof AG.setStatus === 'function') {
                AG.setStatus('LOADED PACKS (' + sfxState.localItems.length + ') \u2713', 'ok');
            }
        },
        onSavePackUrl: function (urlVal) {
            const m = getModules();
            if (!m.store) return;
            m.store.savePrefs({ packUrl: String(urlVal || '').trim() });
        },
        onOpenPackLink: function (packObj) {
            const m = getModules();
            const cfg = m.store && m.store.SFX_PACK_CONFIG;
            const url = (packObj && packObj.releasePageUrl) || (cfg && cfg.releasePageUrl) || 'https://github.com/arkaadiana';
            if (typeof AG.openExternalLink === 'function') {
                AG.openExternalLink(url);
            } else if (typeof root.open === 'function') {
                root.open(url, '_blank');
            }
        },
        onOpenPackPicker: async function () {
            const m = getModules();
            if (!m.store || !m.ui || sfxState.packInstalling) return;
            if (!sfxState.catalogLoaded) {
                await refreshPackCatalog();
            } else {
                sfxState.availablePacks = annotatePacks(m, sfxState.availablePacks);
            }
            if (typeof m.ui.openPackPickerModal === 'function') {
                markPacksSeen(m);
                m.ui.openPackPickerModal(sfxState.availablePacks, function (chosenPacks) {
                    if (Array.isArray(chosenPacks) && chosenPacks.length > 0) {
                        handlers.onInstallPacksBatch(chosenPacks);
                    }
                });
                renderView();
            }
        },
        onInstallPacksBatch: async function (packList) {
            const m = getModules();
            if (!m.store || !m.api || typeof m.api.downloadAndExtractPack !== 'function' || sfxState.packInstalling) return;
            const queue = (Array.isArray(packList) ? packList : []).filter(function (p) {
                return p && p.downloadUrl;
            });
            if (queue.length === 0) return;

            sfxState.packInstalling = true;
            sfxState.packError = '';
            sfxState.source = 'local';
            sfxState.category = 'all';
            renderView();

            let installedCount = 0;
            const failedPacks = [];
            for (let idx = 0; idx < queue.length; idx++) {
                const pack = queue[idx];
                const shortLabel = pack.shortName || pack.name || ('Vol ' + (idx + 1));
                const prefix = queue.length > 1 ? ('(' + (idx + 1) + '/' + queue.length + ') ' + shortLabel + ': ') : '';
                const destDir = typeof m.store.getDefaultPackInstallDir === 'function'
                    ? m.store.getDefaultPackInstallDir(pack.folderName)
                    : '';
                if (!destDir) continue;

                sfxState.installingPackId = pack.id || shortLabel;
                sfxState.packProgressText = prefix + 'Starting...';
                const progStart = document.getElementById('sfx-pack-status-text');
                if (progStart) progStart.textContent = sfxState.packProgressText;
                if (typeof AG.setStatus === 'function') {
                    AG.setStatus(('DOWNLOADING ' + shortLabel + '...').toUpperCase(), '');
                }

                try {
                    await m.api.downloadAndExtractPack(pack.downloadUrl, destDir, function (prog) {
                        if (!prog) return;
                        if (prog.extracting) {
                            sfxState.packProgressText = prefix + 'Extracting...';
                        } else if (typeof prog.pct === 'number') {
                            sfxState.packProgressText = prefix + prog.pct + '%';
                        } else if (prog.receivedBytes) {
                            const mb = (prog.receivedBytes / (1024 * 1024)).toFixed(1);
                            sfxState.packProgressText = prefix + mb + ' MB';
                        }
                        const progLabel = document.getElementById('sfx-pack-status-text');
                        if (progLabel) progLabel.textContent = sfxState.packProgressText;
                    });
                    installedCount++;
                    const updatedEach = m.store.savePrefs({ directoryCleared: false });
                    scanLocal(updatedEach);
                } catch (errPack) {
                    const msg = errPack && errPack.message ? errPack.message : 'Download failed';
                    failedPacks.push(shortLabel + ': ' + msg);
                }
            }

            sfxState.packInstalling = false;
            sfxState.installingPackId = '';
            sfxState.packProgressText = '';
            sfxState.confirmRemove = null;
            if (installedCount > 0) {
                sfxState.groupScope = 'arkasfx';
                sfxState.packScope = 'all';
            }
            sfxState.packError = failedPacks.length > 0 ? failedPacks.join(' | ') : '';
            scanLocal(m.store.loadPrefs());
            await computeItems();

            if (typeof AG.setStatus === 'function') {
                if (failedPacks.length === 0) {
                    AG.setStatus('INSTALLED ' + installedCount + ' PACK(S) (' + sfxState.localItems.length + ') \u2713', 'ok');
                } else if (installedCount > 0) {
                    AG.setStatus(('INSTALLED ' + installedCount + ', FAILED: ' + failedPacks.join(', ')).toUpperCase(), 'warn');
                } else {
                    AG.setStatus(('PACK ERROR: ' + sfxState.packError).toUpperCase(), 'err');
                }
            }
        },
        onInstallFullPack: async function (packObj) {
            const m = getModules();
            if (!m.store || !m.api || typeof m.api.downloadAndExtractPack !== 'function' || sfxState.packInstalling) return;
            if (packObj && packObj.downloadUrl) {
                await handlers.onInstallPacksBatch([packObj]);
                return;
            }
            const prefs = m.store.loadPrefs();
            const manualUrl = prefs.packUrl && prefs.packUrl.trim();
            if (manualUrl) {
                const cfg = m.store.SFX_PACK_CONFIG || {};
                await handlers.onInstallPacksBatch([Object.assign({}, cfg, { downloadUrl: manualUrl })]);
                return;
            }
            await handlers.onOpenPackPicker();
        },
        onTogglePlay: function (item) {
            const m = getModules();
            if (!m.player) return;
            m.player.toggle(item, function (info) {
                sfxState.playingId = info.activeId;
                sfxState.playProgress = info.progress;
                if (m.ui) m.ui.updatePlaybackProgress(getContainer(), info.activeId, info.progress);
            });
        },
        onToggleFavorite: function (item) {
            const m = getModules();
            if (!m.store) return;
            m.store.toggleFavorite(item);
            if (sfxState.category === 'fav') {
                computeItems();
            } else {
                renderView();
            }
        },
        onSelectCustomCategory: function (customVal) {
            sfxState.category = customVal;
            sfxState.forceOnlineQuery = false;
            computeItems();
        },
        onDeleteCustomCategory: function (deletedName) {
            if (sfxState.category === ('custom:' + deletedName)) {
                sfxState.category = 'all';
                computeItems();
            } else {
                renderView();
            }
        },
        onCustomAssignChanged: function () {
            if (sfxState.category && sfxState.category.indexOf('custom:') === 0) {
                computeItems();
            } else {
                renderView();
            }
        },
        getCustomPool: function () {
            const pool = [];
            const seen = {};
            const add = function (it) {
                if (!it || !it.id || seen[it.id]) return;
                seen[it.id] = true;
                pool.push({
                    id: it.id,
                    name: it.name,
                    meta: it.ext ? it.ext.toUpperCase() : (it.category || 'SFX'),
                    snapshot: {
                        id: it.id,
                        name: it.name,
                        category: it.category,
                        ext: it.ext,
                        sizeBytes: it.sizeBytes,
                        durationMs: it.durationMs,
                        durationLabel: it.durationLabel,
                        filePath: it.filePath,
                        previewUrl: it.previewUrl,
                        source: it.source,
                        creator: it.creator
                    }
                });
            };
            (sfxState.localItems || []).forEach(add);
            (sfxState.onlinePool || []).forEach(add);
            (sfxState.cachedItems || []).forEach(add);
            return pool;
        },
        onImportSfx: importSfx
    };

    function init() {
        if (sfxState.initialized) return;
        sfxState.initialized = true;
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('beforeunload', stopPlayback);
        }
        if (typeof root.setTimeout === 'function') {
            root.setTimeout(function () {
                refreshPackCatalog({ silent: true, notifyStatus: true }).catch(function () {});
            }, 3200);
        }
    }

    AG.sfx = {
        init: init,
        onEnterView: onEnterView,
        stopPlayback: stopPlayback,
        importSfx: importSfx,
        getNewPacksCount: function () { return sfxState.newPackCount || 0; }
    };
})(typeof window !== 'undefined' ? window : globalThis);
