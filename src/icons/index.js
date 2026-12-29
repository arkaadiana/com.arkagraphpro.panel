(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};
    const PAGE_SIZE = 48;

    const iconState = {
        initialized: false,
        loadedOnce: false,
        source: 'offline',
        filter: 'all',
        offlineCategory: 'all',
        onlinePrefix: 'all',
        styleFilter: 'all',
        search: '',
        limit: PAGE_SIZE,
        loading: false,
        offlineNotice: false,
        offlineList: [],
        rawOnlineItems: [],
        items: [],
        searchTimer: null,
        onlineReqSeq: 0
    };

    function getModules() {
        return {
            store: root.ArkaGraphIconStore,
            api: root.ArkaGraphIconApi,
            parser: root.ArkaGraphSvgParser,
            ui: root.ArkaGraphIconRender
        };
    }

    function getContainer() {
        return (AG.dom && AG.dom.vaultIconsPane) || document.getElementById('vault-pane-icons');
    }

    function applyStyleFilter(list) {
        const sf = iconState.styleFilter || 'all';
        if (sf === 'all') return list;
        return list.filter(function (icon) {
            const st = icon.style || 'stroke';
            if (sf === 'stroke') return st === 'stroke' || st === 'mixed';
            if (sf === 'fill') return st === 'fill' || st === 'mixed';
            return true;
        });
    }

    function computeCategoryCounts(prefs, offlineCats) {
        const m = getModules();
        const favCount = m.store ? m.store.resolveIconList(prefs.favorites).length : (prefs.favorites || []).length;
        const recentCount = m.store ? m.store.resolveIconList(prefs.recent).length : (prefs.recent || []).length;

        const out = {
            all: 0,
            fav: favCount,
            recent: recentCount,
            byCategory: {},
            byPrefix: {}
        };

        if (iconState.source === 'offline') {
            const styled = applyStyleFilter(iconState.offlineList);
            out.all = styled.length;
            (offlineCats || []).forEach(function (cat) {
                out.byCategory[cat] = styled.filter(function (ic) {
                    return Array.isArray(ic.categories) && ic.categories.indexOf(cat) !== -1;
                }).length;
            });
        } else {
            const pool = applyStyleFilter(iconState.rawOnlineItems || []);
            out.all = pool.length;
            pool.forEach(function (ic) {
                out.byPrefix[ic.prefix] = (out.byPrefix[ic.prefix] || 0) + 1;
            });
        }
        return out;
    }

    function renderView() {
        const m = getModules();
        const container = getContainer();
        if (!container || !m.store || !m.ui) return;
        const prefs = m.store.loadPrefs();
        const offlineCats = typeof m.store.getOfflineCategories === 'function' ? m.store.getOfflineCategories() : [];
        const onlineSets = m.api ? m.api.ALLOWED_SETS : [];
        const counts = computeCategoryCounts(prefs, offlineCats);
        m.ui.render(container, iconState, prefs, counts, offlineCats, onlineSets, handlers);
    }

    function filterLocalIcons(list, query) {
        const q = String(query || '').trim().toLowerCase();
        if (!q) return list;
        const tokens = q.split(/\s+/).filter(Boolean);
        return list.filter(function (icon) {
            const hay = icon.searchText || (icon.id + ' ' + icon.name.replace(/-/g, ' ')).toLowerCase();
            for (let i = 0; i < tokens.length; i++) {
                if (hay.indexOf(tokens[i]) === -1) return false;
            }
            return true;
        });
    }

    async function computeItems() {
        const m = getModules();
        if (!m.store) return;
        const prefs = m.store.loadPrefs();
        iconState.offlineNotice = false;

        if (iconState.filter && iconState.filter.indexOf('custom:') === 0) {
            const catName = iconState.filter.slice(7);
            const customList = (AG.customCats && typeof AG.customCats.getCustomItems === 'function')
                ? AG.customCats.getCustomItems('icons', catName)
                : [];
            iconState.items = applyStyleFilter(filterLocalIcons(customList, iconState.search));
            renderView();
            return;
        }

        if (iconState.filter === 'fav') {
            const favList = m.store.resolveIconList(prefs.favorites);
            iconState.items = applyStyleFilter(filterLocalIcons(favList, iconState.search));
            renderView();
            return;
        }

        if (iconState.filter === 'recent') {
            const recentList = m.store.resolveIconList(prefs.recent);
            iconState.items = applyStyleFilter(filterLocalIcons(recentList, iconState.search));
            renderView();
            return;
        }

        if (iconState.source === 'offline') {
            if (!iconState.loadedOnce) {
                iconState.offlineList = await m.store.loadOfflinePack();
                iconState.loadedOnce = true;
            }
            let baseList = iconState.offlineList;
            if (iconState.offlineCategory && iconState.offlineCategory !== 'all') {
                const targetCat = iconState.offlineCategory;
                baseList = baseList.filter(function (ic) {
                    return Array.isArray(ic.categories) && ic.categories.indexOf(targetCat) !== -1;
                });
            }
            iconState.items = applyStyleFilter(filterLocalIcons(baseList, iconState.search));
            renderView();
            return;
        }

        const q = String(iconState.search || '').trim();
        if (!q) {
            const cached = m.store.getAllCachedIconsList();
            iconState.rawOnlineItems = cached;
            const filteredByPack = iconState.onlinePrefix !== 'all'
                ? cached.filter(function (ic) { return ic.prefix === iconState.onlinePrefix; })
                : cached;
            iconState.items = applyStyleFilter(filteredByPack);
            iconState.loading = false;
            renderView();
            return;
        }

        const seq = ++iconState.onlineReqSeq;
        iconState.loading = true;
        renderView();
        const res = m.api
            ? await m.api.searchOnline(q, iconState.onlinePrefix, m.store)
            : { ok: false, offline: true, icons: [] };
        if (seq !== iconState.onlineReqSeq) return;
        iconState.loading = false;
        iconState.offlineNotice = !!res.offline;
        iconState.rawOnlineItems = Array.isArray(res.icons) ? res.icons : [];
        iconState.items = applyStyleFilter(iconState.rawOnlineItems);
        renderView();
    }

    async function onEnterView() {
        const m = getModules();
        if (m.store) {
            const prefs = m.store.loadPrefs();
            iconState.source = prefs.source || 'offline';
        }
        if (!iconState.loadedOnce) {
            iconState.offlineList = m.store ? await m.store.loadOfflinePack() : [];
            iconState.loadedOnce = true;
        }
        await computeItems();
    }

    async function importIcon(iconObj) {
        const m = getModules();
        if (!iconObj || !m.store || !m.parser) return;

        let resolvedIcon = iconObj;
        if (!resolvedIcon.body && m.api) {
            AG.setStatus('FETCHING ICON...', '');
            resolvedIcon = await m.api.ensureIconBody(resolvedIcon, m.store);
        }
        if (!resolvedIcon || !resolvedIcon.body) {
            AG.setStatus('ICON VECTOR UNAVAILABLE', 'err');
            return;
        }

        const prefs = m.store.loadPrefs();
        const parsed = m.parser.parseIconToAE(resolvedIcon, prefs.size);
        if (!parsed.paths || parsed.paths.length === 0) {
            AG.setStatus('NO VECTOR PATHS IN ICON', 'err');
            return;
        }

        m.store.recordRecent(resolvedIcon);
        if (iconState.filter === 'recent') {
            await computeItems();
        }

        const payload = {
            name: resolvedIcon.name,
            size: prefs.size,
            colorHex: prefs.color,
            strokeWidth: prefs.strokeWidth,
            addTrimPaths: prefs.addTrimPaths === true,
            insertAtCti: prefs.insertAtCti !== false,
            paths: parsed.paths
        };

        if (!AG.csInterface) {
            AG.setStatus('PREVIEW: ICON "' + resolvedIcon.name.toUpperCase() + '" (' + parsed.paths.length + ' PATHS) \u2713', 'ok');
            return;
        }

        AG.setStatus('CREATING SHAPE LAYER...', '');
        try {
            const raw = await AG.host.createIconLayer(payload);
            const res = JSON.parse(raw);
            if (res && res.ok) {
                AG.setStatus('ICON ADDED: ' + String(res.layerName || resolvedIcon.name).toUpperCase() + ' \u2713', 'ok');
            } else {
                AG.setStatus((res && res.error ? res.error : 'ICON IMPORT FAILED').toUpperCase(), 'err');
            }
        } catch (err) {
            AG.setStatus(('ICON ERROR: ' + (err.message || err)).toUpperCase(), 'err');
        }
    }

    const handlers = {
        onSearchInput: function (val) {
            iconState.search = val;
            iconState.limit = PAGE_SIZE;
            if (iconState.searchTimer) clearTimeout(iconState.searchTimer);
            const delay = iconState.source === 'online' ? 180 : 80;
            iconState.searchTimer = setTimeout(function () {
                iconState.searchTimer = null;
                computeItems();
            }, delay);
        },
        onSourceChange: function (src) {
            const nextSrc = src === 'online' ? 'online' : 'offline';
            if (iconState.source === nextSrc) return;
            iconState.source = nextSrc;
            iconState.limit = PAGE_SIZE;
            iconState.onlineReqSeq++;
            const m = getModules();
            if (m.store) m.store.savePrefs({ source: nextSrc });
            computeItems();
        },
        onFilterChange: function (filterId) {
            iconState.filter = filterId;
            if (filterId === 'all') {
                iconState.offlineCategory = 'all';
                iconState.onlinePrefix = 'all';
            }
            iconState.limit = PAGE_SIZE;
            computeItems();
        },
        onOfflineCategoryChange: function (cat) {
            iconState.offlineCategory = cat || 'all';
            iconState.filter = 'all';
            iconState.limit = PAGE_SIZE;
            computeItems();
        },
        onOnlinePrefixChange: function (prefix) {
            iconState.onlinePrefix = prefix || 'all';
            iconState.filter = 'all';
            iconState.limit = PAGE_SIZE;
            computeItems();
        },
        onStyleFilterChange: function (styleId) {
            iconState.styleFilter = (styleId === 'stroke' || styleId === 'fill') ? styleId : 'all';
            iconState.limit = PAGE_SIZE;
            computeItems();
        },
        onQuickSearch: function (term) {
            iconState.search = term;
            iconState.filter = 'all';
            iconState.limit = PAGE_SIZE;
            const searchEl = document.getElementById('icons-search-input');
            if (searchEl) searchEl.value = term;
            computeItems();
        },
        onResetFilters: function () {
            iconState.search = '';
            iconState.filter = 'all';
            iconState.offlineCategory = 'all';
            iconState.onlinePrefix = 'all';
            iconState.styleFilter = 'all';
            iconState.limit = PAGE_SIZE;
            const searchEl = document.getElementById('icons-search-input');
            if (searchEl) searchEl.value = '';
            computeItems();
        },
        onSizeChange: function (sizeVal) {
            const m = getModules();
            if (m.store) m.store.savePrefs({ size: sizeVal });
            renderView();
        },
        onStrokeChange: function (strokeVal) {
            const m = getModules();
            if (m.store) m.store.savePrefs({ strokeWidth: strokeVal });
            renderView();
        },
        onColorChange: function (hex) {
            const m = getModules();
            if (m.store) m.store.savePrefs({ color: hex });
            renderView();
        },
        onToggleTrim: function (checked) {
            const m = getModules();
            if (m.store) m.store.savePrefs({ addTrimPaths: checked });
        },
        onToggleCti: function (checked) {
            const m = getModules();
            if (m.store) m.store.savePrefs({ insertAtCti: checked });
        },
        onToggleFavorite: function (icon) {
            const m = getModules();
            if (!m.store) return;
            m.store.toggleFavorite(icon);
            if (iconState.filter && iconState.filter.indexOf('custom:') === 0) {
            const catName = iconState.filter.slice(7);
            const customList = (AG.customCats && typeof AG.customCats.getCustomItems === 'function')
                ? AG.customCats.getCustomItems('icons', catName)
                : [];
            iconState.items = applyStyleFilter(filterLocalIcons(customList, iconState.search));
            renderView();
            return;
        }

        if (iconState.filter === 'fav') {
                computeItems();
            } else {
                renderView();
            }
        },
        onLoadMore: function () {
            iconState.limit += PAGE_SIZE;
            renderView();
        },
        onSelectCustomCategory: function (customVal) {
            iconState.filter = customVal;
            iconState.offlineCategory = 'all';
            iconState.onlinePrefix = 'all';
            iconState.limit = PAGE_SIZE;
            computeItems();
        },
        onDeleteCustomCategory: function (deletedName) {
            if (iconState.filter === ('custom:' + deletedName)) {
                iconState.filter = 'all';
                computeItems();
            } else {
                renderView();
            }
        },
        onCustomAssignChanged: function () {
            if (iconState.filter && iconState.filter.indexOf('custom:') === 0) {
                computeItems();
            } else {
                renderView();
            }
        },
        getCustomPool: function () {
            const pool = [];
            const seen = {};
            const add = function (ic) {
                if (!ic || !ic.id || seen[ic.id]) return;
                seen[ic.id] = true;
                pool.push({
                    id: ic.id,
                    name: ic.name,
                    meta: ic.prefix || 'icon',
                    snapshot: {
                        id: ic.id,
                        prefix: ic.prefix,
                        name: ic.name,
                        body: ic.body,
                        width: ic.width,
                        height: ic.height,
                        style: ic.style
                    }
                });
            };
            (iconState.rawOnlineItems || []).forEach(add);
            (iconState.offlineList || []).slice(0, 300).forEach(add);
            return pool;
        },
        onImportIcon: importIcon
    };

    function init() {
        if (iconState.initialized) return;
        iconState.initialized = true;
    }

    AG.icons = {
        init: init,
        onEnterView: onEnterView,
        importIcon: importIcon
    };
})(typeof window !== 'undefined' ? window : globalThis);
