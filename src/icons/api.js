(function (root) {
    'use strict';

    const ICONIFY_API = 'https://api.iconify.design';
    const REQUEST_TIMEOUT_MS = 6000;

    const ALLOWED_SETS = [
        { prefix: 'lucide', label: 'Lucide' },
        { prefix: 'ph', label: 'Phosphor' },
        { prefix: 'tabler', label: 'Tabler' },
        { prefix: 'mdi', label: 'Material' },
        { prefix: 'ri', label: 'Remix' },
        { prefix: 'simple-icons', label: 'Brands' }
    ];

    const ALLOWED_PREFIX_LIST = ALLOWED_SETS.map(function (s) { return s.prefix; });

    async function fetchJsonWithTimeout(url, timeoutMs) {
        const fetchFn = typeof root.fetch === 'function' ? root.fetch : null;
        if (!fetchFn) {
            throw new Error('Fetch API unavailable');
        }
        const limit = Number(timeoutMs) > 0 ? Number(timeoutMs) : REQUEST_TIMEOUT_MS;
        let controller = typeof root.AbortController === 'function' ? new root.AbortController() : null;
        let timerId = null;
        if (controller) {
            timerId = setTimeout(function () {
                try { controller.abort(); } catch (e) {}
            }, limit);
        }
        try {
            const res = await fetchFn(url, controller ? { signal: controller.signal } : undefined);
            if (!res || !res.ok) {
                throw new Error('HTTP ' + (res ? res.status : 0));
            }
            return await res.json();
        } finally {
            if (timerId) clearTimeout(timerId);
        }
    }

    async function fetchBatchByPrefix(prefix, iconNames, store) {
        if (!prefix || !Array.isArray(iconNames) || !iconNames.length) return [];
        const chunks = [];
        for (let i = 0; i < iconNames.length; i += 48) {
            chunks.push(iconNames.slice(i, i + 48));
        }
        const collected = [];
        for (let c = 0; c < chunks.length; c++) {
            const url = ICONIFY_API + '/' + encodeURIComponent(prefix) + '.json?icons=' + encodeURIComponent(chunks[c].join(','));
            const data = await fetchJsonWithTimeout(url, REQUEST_TIMEOUT_MS);
            if (!data || !data.icons || typeof data.icons !== 'object') continue;
            const defaultW = Number(data.width) > 0 ? Number(data.width) : 24;
            const defaultH = Number(data.height) > 0 ? Number(data.height) : 24;
            Object.keys(data.icons).forEach(function (name) {
                const entry = data.icons[name];
                if (!entry || typeof entry.body !== 'string') return;
                const styleVal = (store && typeof store.detectIconStyle === 'function')
                    ? store.detectIconStyle(entry.body)
                    : (/\bstroke\s*=\s*["'](?!none["'])/i.test(entry.body) ? 'stroke' : 'fill');
                collected.push({
                    id: prefix + ':' + name,
                    prefix: prefix,
                    name: name,
                    body: entry.body,
                    width: Number(entry.width) > 0 ? Number(entry.width) : defaultW,
                    height: Number(entry.height) > 0 ? Number(entry.height) : defaultH,
                    style: styleVal
                });
            });
        }
        if (store && collected.length > 0) {
            store.cacheIcons(collected);
        }
        return collected;
    }

    async function hydrateIconIds(fullIds, store) {
        const resultMap = {};
        const missingByPrefix = {};

        for (let i = 0; i < fullIds.length; i++) {
            const fullId = String(fullIds[i] || '');
            if (!fullId || fullId.indexOf(':') === -1) continue;
            const cached = store ? store.getCachedIcon(fullId) : null;
            if (cached && cached.body) {
                resultMap[fullId] = cached;
            } else {
                const parts = fullId.split(':');
                const prefix = parts[0];
                const name = parts.slice(1).join(':');
                if (!missingByPrefix[prefix]) missingByPrefix[prefix] = [];
                missingByPrefix[prefix].push(name);
            }
        }

        const missingPrefixes = Object.keys(missingByPrefix);
        if (missingPrefixes.length > 0) {
            const batches = await Promise.all(missingPrefixes.map(function (prefix) {
                return fetchBatchByPrefix(prefix, missingByPrefix[prefix], store).catch(function () { return []; });
            }));
            for (let b = 0; b < batches.length; b++) {
                const items = batches[b];
                for (let j = 0; j < items.length; j++) {
                    resultMap[items[j].id] = items[j];
                }
            }
        }

        const ordered = [];
        for (let i = 0; i < fullIds.length; i++) {
            if (resultMap[fullIds[i]]) ordered.push(resultMap[fullIds[i]]);
        }
        return ordered;
    }

    async function searchOnline(query, selectedPrefix, store) {
        const q = String(query || '').trim();
        if (!q) {
            const cachedList = store ? store.getAllCachedIconsList() : [];
            const filtered = selectedPrefix && selectedPrefix !== 'all'
                ? cachedList.filter(function (ic) { return ic.prefix === selectedPrefix; })
                : cachedList;
            return { ok: true, fromCache: true, offline: false, icons: filtered };
        }

        const prefixes = (selectedPrefix && selectedPrefix !== 'all' && ALLOWED_PREFIX_LIST.indexOf(selectedPrefix) !== -1)
            ? selectedPrefix
            : ALLOWED_PREFIX_LIST.join(',');
        const cacheKey = prefixes + '::' + q.toLowerCase();

        try {
            const searchUrl = ICONIFY_API + '/search?query=' + encodeURIComponent(q) + '&prefixes=' + encodeURIComponent(prefixes) + '&limit=144';
            const data = await fetchJsonWithTimeout(searchUrl, REQUEST_TIMEOUT_MS);
            const rawIds = Array.isArray(data && data.icons) ? data.icons : [];
            if (store && rawIds.length > 0) {
                store.cacheSearch(cacheKey, rawIds);
            }
            const hydrated = await hydrateIconIds(rawIds, store);
            return { ok: true, fromCache: false, offline: false, icons: hydrated };
        } catch (err) {
            const cachedSearch = store ? store.getCachedSearch(cacheKey) : null;
            if (cachedSearch && Array.isArray(cachedSearch.ids) && cachedSearch.ids.length > 0) {
                const hydratedCache = cachedSearch.ids.map(function (id) {
                    return store.getCachedIcon(id);
                }).filter(Boolean);
                return { ok: true, fromCache: true, offline: true, icons: hydratedCache };
            }

            const lowerQ = q.toLowerCase();
            const fallbackIcons = store ? store.getAllCachedIconsList().filter(function (ic) {
                if (selectedPrefix && selectedPrefix !== 'all' && ic.prefix !== selectedPrefix) return false;
                return (ic.id + ' ' + ic.name).toLowerCase().indexOf(lowerQ) !== -1;
            }) : [];

            return {
                ok: false,
                fromCache: true,
                offline: true,
                error: err && err.message ? err.message : 'Network unavailable',
                icons: fallbackIcons
            };
        }
    }

    async function ensureIconBody(iconObj, store) {
        if (!iconObj || !iconObj.id) return null;
        if (iconObj.body) return iconObj;
        const cached = store ? store.getCachedIcon(iconObj.id) : null;
        if (cached && cached.body) return cached;
        const hydrated = await hydrateIconIds([iconObj.id], store);
        return hydrated.length ? hydrated[0] : null;
    }

    root.ArkaGraphIconApi = {
        ALLOWED_SETS: ALLOWED_SETS.slice(),
        searchOnline: searchOnline,
        ensureIconBody: ensureIconBody
    };
})(typeof window !== 'undefined' ? window : globalThis);
