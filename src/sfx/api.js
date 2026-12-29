(function (root) {
    'use strict';

    const OPENVERSE_ENDPOINT = 'https://api.openverse.org/v1/audio/';
    const SOUNDZA_SAMPLES_ENDPOINT = 'https://api.soundza.com/v1/sounds/samples';
    const USER_AGENT = 'ArkaGraph/3.0 (After Effects CEP)';
    const TIMEOUT_MS = 8000;
    const DISK_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
    const ALLOWED_EXTS = { wav: true, mp3: true, aif: true, aiff: true, m4a: true };
    const SEARCH_MEMORY_CACHE = {};
    let SOUNDZA_MEMORY_LIST = null;

    function getNodeNet() {
        try {
            const nodeRequire = typeof root.require === 'function' ? root.require : (typeof require === 'function' ? require : null);
            if (!nodeRequire) return null;
            return {
                fs: nodeRequire('fs'),
                path: nodeRequire('path'),
                http: nodeRequire('http'),
                https: nodeRequire('https')
            };
        } catch (e) {
            return null;
        }
    }

    function formatDurationMs(ms) {
        const val = Number(ms);
        if (!Number.isFinite(val) || val <= 0) return '';
        const sec = val / 1000;
        if (sec < 60) {
            return sec.toFixed(1) + 's';
        }
        const mins = Math.floor(sec / 60);
        const rem = Math.round(sec % 60);
        return mins + ':' + (rem < 10 ? '0' : '') + rem;
    }

    function extractExtension(item) {
        const ft = String((item && item.filetype) || '').toLowerCase().replace(/^\./, '').trim();
        if (ft) return ft;
        const url = String((item && item.url) || '').split('?')[0].toLowerCase();
        const dot = url.lastIndexOf('.');
        if (dot !== -1) {
            return url.slice(dot + 1);
        }
        return '';
    }

    function sanitizeSlug(str) {
        const clean = String(str || '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 42);
        return clean || 'sfx';
    }

    function normalizeOpenverseResults(data, categoryLabel) {
        const raw = (data && Array.isArray(data.results)) ? data.results : [];
        const out = [];
        for (let i = 0; i < raw.length; i++) {
            const item = raw[i];
            if (!item || !item.id || !item.url) continue;
            const ext = extractExtension(item);
            if (!ALLOWED_EXTS[ext]) continue;
            const durMs = Number(item.duration) || 0;
            const title = String(item.title || '').trim() || ('Audio ' + item.id);
            out.push({
                id: 'ov:' + String(item.id),
                rawId: String(item.id),
                name: title,
                category: categoryLabel || 'CC0',
                ext: ext,
                sizeBytes: Number(item.filesize) || 0,
                durationMs: durMs,
                durationLabel: formatDurationMs(durMs),
                filePath: '',
                previewUrl: String(item.url),
                source: 'online',
                creator: String(item.creator || item.source || '')
            });
        }
        return out;
    }

    function httpGetJsonNode(url, redirectsLeft) {
        const net = getNodeNet();
        if (!net) return Promise.reject(new Error('Node net unavailable'));
        const remaining = typeof redirectsLeft === 'number' ? redirectsLeft : 5;
        return new Promise(function (resolve, reject) {
            const client = url.indexOf('https://') === 0 ? net.https : net.http;
            const req = client.get(url, {
                headers: {
                    'User-Agent': USER_AGENT,
                    'Accept': 'application/json'
                }
            }, function (res) {
                const status = res.statusCode || 0;
                if ((status === 301 || status === 302 || status === 307 || status === 308) && res.headers.location && remaining > 0) {
                    const nextUrl = new URL(res.headers.location, url).toString();
                    res.resume();
                    httpGetJsonNode(nextUrl, remaining - 1).then(resolve, reject);
                    return;
                }
                if (status === 429) {
                    res.resume();
                    reject(new Error('RATE_LIMIT'));
                    return;
                }
                if (status < 200 || status >= 300) {
                    res.resume();
                    reject(new Error('HTTP ' + status));
                    return;
                }
                const chunks = [];
                res.on('data', function (c) { chunks.push(c); });
                res.on('end', function () {
                    try {
                        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
                    } catch (err) {
                        reject(err);
                    }
                });
            });
            req.setTimeout(TIMEOUT_MS, function () {
                req.destroy(new Error('TIMEOUT'));
            });
            req.on('error', reject);
        });
    }

    async function fetchOpenverseJson(url) {
        const net = getNodeNet();
        if (net && typeof root.fetch !== 'function') {
            return await httpGetJsonNode(url, 5);
        }
        if (net) {
            return await httpGetJsonNode(url, 5);
        }
        const fetchFn = typeof root.fetch === 'function' ? root.fetch : null;
        if (!fetchFn) {
            throw new Error('Network client unavailable');
        }
        const controller = typeof root.AbortController === 'function' ? new root.AbortController() : null;
        let timerId = null;
        if (controller) {
            timerId = setTimeout(function () {
                try { controller.abort(); } catch (e) {}
            }, TIMEOUT_MS);
        }
        try {
            const res = await fetchFn(url, {
                signal: controller ? controller.signal : undefined,
                headers: { 'Accept': 'application/json' }
            });
            if (res && res.status === 429) {
                throw new Error('RATE_LIMIT');
            }
            if (!res || !res.ok) {
                throw new Error('HTTP ' + (res ? res.status : 0));
            }
            return await res.json();
        } finally {
            if (timerId) clearTimeout(timerId);
        }
    }

    function readDiskSearchCache(cacheDir) {
        const net = getNodeNet();
        if (!net || !cacheDir) return {};
        const filePath = net.path.join(cacheDir, 'sfx-search-cache.json');
        try {
            if (!net.fs.existsSync(filePath)) return {};
            const parsed = JSON.parse(net.fs.readFileSync(filePath, 'utf8'));
            return (parsed && typeof parsed === 'object') ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function writeDiskSearchEntry(cacheDir, key, items, categoryLabel) {
        const net = getNodeNet();
        if (!net || !cacheDir || !key || !Array.isArray(items)) return;
        try {
            ensureDirSync(net.fs, net.path, cacheDir);
            const map = readDiskSearchCache(cacheDir);
            map[key] = {
                ts: Date.now(),
                category: categoryLabel || 'CC0',
                items: items
            };
            const keys = Object.keys(map);
            if (keys.length > 40) {
                keys.sort(function (a, b) {
                    return (Number(map[a] && map[a].ts) || 0) - (Number(map[b] && map[b].ts) || 0);
                });
                for (let i = 0; i < keys.length - 40; i++) {
                    delete map[keys[i]];
                }
            }
            net.fs.writeFileSync(net.path.join(cacheDir, 'sfx-search-cache.json'), JSON.stringify(map), 'utf8');
        } catch (e) {}
    }

    function loadSavedOnlinePool(cacheDir) {
        const map = readDiskSearchCache(cacheDir);
        const byId = {};
        const out = [];
        Object.keys(map).forEach(function (k) {
            const entry = map[k];
            if (!entry || !Array.isArray(entry.items)) return;
            for (let i = 0; i < entry.items.length; i++) {
                const it = entry.items[i];
                if (!it || !it.id || byId[it.id]) continue;
                byId[it.id] = true;
                out.push(it);
            }
        });
        return out;
    }

    function normalizeSoundzaSamples(data, queryStr, categoryLabel) {
        const raw = (data && Array.isArray(data.sounds)) ? data.sounds : [];
        const q = String(queryStr || '').trim().toLowerCase();
        const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
        const mapped = [];
        const fallbackAll = [];
        for (let i = 0; i < raw.length; i++) {
            const s = raw[i];
            if (!s || !s.id) continue;
            const previews = Array.isArray(s.preview_files) ? s.preview_files : [];
            const mp3Preview = previews.find(function (p) { return p && p.link; });
            if (!mp3Preview || !mp3Preview.link) continue;
            const durMs = Math.round((Number(s.duration) || 0) * 1000);
            const item = {
                id: 'sz:' + String(s.id),
                rawId: String(s.id),
                name: String(s.title || s.id),
                category: categoryLabel || 'CC0',
                ext: 'mp3',
                sizeBytes: Number(s.size_bytes) || 0,
                durationMs: durMs,
                durationLabel: formatDurationMs(durMs),
                filePath: '',
                previewUrl: String(mp3Preview.link),
                source: 'online',
                creator: 'Soundza'
            };
            fallbackAll.push(item);
            if (tokens.length > 0) {
                const tagsText = Array.isArray(s.tags) ? s.tags.join(' ') : '';
                const hay = (s.title + ' ' + (s.description || '') + ' ' + tagsText).toLowerCase();
                let hits = true;
                for (let t = 0; t < tokens.length; t++) {
                    if (hay.indexOf(tokens[t]) === -1) { hits = false; break; }
                }
                if (hits) mapped.push(item);
            }
        }
        return mapped.length > 0 ? mapped : fallbackAll;
    }

    async function fetchSoundzaFallback(queryStr, categoryLabel) {
        try {
            if (!SOUNDZA_MEMORY_LIST) {
                SOUNDZA_MEMORY_LIST = await fetchOpenverseJson(SOUNDZA_SAMPLES_ENDPOINT);
            }
            return normalizeSoundzaSamples(SOUNDZA_MEMORY_LIST, queryStr, categoryLabel);
        } catch (e) {
            return [];
        }
    }

    async function searchOpenverse(query, categoryLabel, store) {
        const q = String(query || '').trim();
        if (!q) {
            return { ok: true, items: [], rateLimited: false, offline: false, fallbackUsed: false };
        }
        const cacheKey = q.toLowerCase();
        const cacheDir = (store && typeof store.getCacheDir === 'function') ? store.getCacheDir() : '';
        const cached = SEARCH_MEMORY_CACHE[cacheKey];
        if (cached && (Date.now() - cached.ts) < 5 * 60 * 1000) {
            return { ok: true, fromCache: true, items: cached.items, rateLimited: false, offline: false, fallbackUsed: false };
        }

        if (cacheDir) {
            const diskMap = readDiskSearchCache(cacheDir);
            const diskEntry = diskMap[cacheKey];
            if (diskEntry && Array.isArray(diskEntry.items) && diskEntry.items.length > 0 && (Date.now() - Number(diskEntry.ts || 0)) < DISK_CACHE_TTL_MS) {
                SEARCH_MEMORY_CACHE[cacheKey] = { ts: Date.now(), items: diskEntry.items };
                return { ok: true, fromCache: true, items: diskEntry.items, rateLimited: false, offline: false, fallbackUsed: false };
            }
        }

        const url = OPENVERSE_ENDPOINT + '?q=' + encodeURIComponent(q) + '&license=cc0&page_size=20';
        try {
            const data = await fetchOpenverseJson(url);
            const items = normalizeOpenverseResults(data, categoryLabel || q);
            SEARCH_MEMORY_CACHE[cacheKey] = { ts: Date.now(), items: items };
            if (cacheDir && items.length > 0) {
                writeDiskSearchEntry(cacheDir, cacheKey, items, categoryLabel || q);
            }
            return { ok: true, fromCache: false, items: items, rateLimited: false, offline: false, fallbackUsed: false };
        } catch (err) {
            const msg = err && err.message ? err.message : String(err);
            const isRateLimit = msg === 'RATE_LIMIT';
            const isHttpErr = !isRateLimit && /^HTTP\s+\d+/i.test(msg);
            if (isRateLimit) {
                const fallbackItems = await fetchSoundzaFallback(q, categoryLabel || q);
                if (fallbackItems.length > 0) {
                    return {
                        ok: true,
                        items: fallbackItems,
                        rateLimited: false,
                        offline: false,
                        fallbackUsed: true
                    };
                }
            }
            return {
                ok: false,
                items: cached ? cached.items : [],
                rateLimited: isRateLimit,
                offline: !isRateLimit && !isHttpErr,
                fallbackUsed: false,
                error: msg
            };
        }
    }

    function ensureDirSync(fs, path, dirPath) {
        if (!dirPath || fs.existsSync(dirPath)) return;
        const parent = path.dirname(dirPath);
        if (parent && parent !== dirPath && !fs.existsSync(parent)) {
            ensureDirSync(fs, path, parent);
        }
        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath);
        }
    }

    function downloadUrlToFile(net, url, destPath, redirectsLeft) {
        const remaining = typeof redirectsLeft === 'number' ? redirectsLeft : 5;
        return new Promise(function (resolve, reject) {
            const client = url.indexOf('https://') === 0 ? net.https : net.http;
            const req = client.get(url, {
                headers: {
                    'User-Agent': USER_AGENT,
                    'Accept': '*/*'
                }
            }, function (res) {
                const status = res.statusCode || 0;
                if ((status === 301 || status === 302 || status === 307 || status === 308) && res.headers.location && remaining > 0) {
                    const nextUrl = new URL(res.headers.location, url).toString();
                    res.resume();
                    downloadUrlToFile(net, nextUrl, destPath, remaining - 1).then(resolve, reject);
                    return;
                }
                if (status < 200 || status >= 300) {
                    res.resume();
                    reject(new Error('Download HTTP ' + status));
                    return;
                }
                const tmpPath = destPath + '.tmp';
                const stream = net.fs.createWriteStream(tmpPath);
                res.pipe(stream);
                stream.on('finish', function () {
                    stream.close(function () {
                        try {
                            if (net.fs.existsSync(destPath)) net.fs.unlinkSync(destPath);
                            net.fs.renameSync(tmpPath, destPath);
                            resolve(destPath);
                        } catch (eRename) {
                            reject(eRename);
                        }
                    });
                });
                stream.on('error', function (errStream) {
                    try { if (net.fs.existsSync(tmpPath)) net.fs.unlinkSync(tmpPath); } catch (eDel) {}
                    reject(errStream);
                });
            });
            req.setTimeout(15000, function () {
                req.destroy(new Error('Download timeout'));
            });
            req.on('error', reject);
        });
    }

    async function downloadToCache(item, cacheDir, store) {
        if (!item) throw new Error('Invalid SFX item');
        if (item.filePath) {
            const netCheck = getNodeNet();
            if (!netCheck || (netCheck.fs.existsSync(item.filePath) && netCheck.fs.statSync(item.filePath).size > 0)) {
                return item.filePath;
            }
        }
        const net = getNodeNet();
        if (!net) throw new Error('Node file download unavailable');
        if (!cacheDir) throw new Error('Cache folder unavailable');
        ensureDirSync(net.fs, net.path, cacheDir);

        const ext = (item.ext && ALLOWED_EXTS[item.ext.toLowerCase()]) ? item.ext.toLowerCase() : 'mp3';
        const safeName = sanitizeSlug(item.name);
        const safeId = sanitizeSlug(item.rawId || item.id);
        const destPath = net.path.join(cacheDir, safeName + '-' + safeId + '.' + ext);

        if (net.fs.existsSync(destPath) && net.fs.statSync(destPath).size > 0) {
            return destPath;
        }
        if (!item.previewUrl) {
            throw new Error('Missing audio URL');
        }
        await downloadUrlToFile(net, item.previewUrl, destPath, 5);
        if (store && typeof store.saveCacheMetaEntry === 'function') {
            store.saveCacheMetaEntry(cacheDir, Object.assign({}, item, { filePath: destPath, ext: ext }));
        }
        return destPath;
    }

    function downloadZipWithProgress(net, url, zipPath, redirectsLeft, onProgress) {
        const remaining = typeof redirectsLeft === 'number' ? redirectsLeft : 8;
        return new Promise(function (resolve, reject) {
            const client = url.indexOf('https://') === 0 ? net.https : net.http;
            const req = client.get(url, {
                headers: {
                    'User-Agent': USER_AGENT,
                    'Accept': '*/*'
                }
            }, function (res) {
                const status = res.statusCode || 0;
                if ((status === 301 || status === 302 || status === 307 || status === 308) && res.headers.location && remaining > 0) {
                    const nextUrl = new URL(res.headers.location, url).toString();
                    res.resume();
                    downloadZipWithProgress(net, nextUrl, zipPath, remaining - 1, onProgress).then(resolve, reject);
                    return;
                }
                if (status < 200 || status >= 300) {
                    res.resume();
                    reject(new Error('HTTP ' + status));
                    return;
                }
                const totalBytes = Number(res.headers['content-length']) || 0;
                let receivedBytes = 0;
                const tmpPath = zipPath + '.part';
                const stream = net.fs.createWriteStream(tmpPath);
                res.on('data', function (chunk) {
                    receivedBytes += chunk.length;
                    if (typeof onProgress === 'function') {
                        const pct = totalBytes > 0 ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100)) : null;
                        onProgress({ receivedBytes: receivedBytes, totalBytes: totalBytes, pct: pct });
                    }
                });
                res.pipe(stream);
                stream.on('finish', function () {
                    stream.close(function () {
                        try {
                            if (net.fs.existsSync(zipPath)) net.fs.unlinkSync(zipPath);
                            net.fs.renameSync(tmpPath, zipPath);
                            resolve(zipPath);
                        } catch (eRename) {
                            reject(eRename);
                        }
                    });
                });
                stream.on('error', function (errStream) {
                    try { if (net.fs.existsSync(tmpPath)) net.fs.unlinkSync(tmpPath); } catch (eDel) {}
                    reject(errStream);
                });
            });
            req.setTimeout(60000, function () {
                req.destroy(new Error('Download timeout'));
            });
            req.on('error', reject);
        });
    }

    function isValidZipSignature(fs, zipPath) {
        try {
            const fd = fs.openSync(zipPath, 'r');
            const buf = Buffer.alloc(4);
            const readBytes = fs.readSync(fd, buf, 0, 4, 0);
            fs.closeSync(fd);
            return readBytes >= 2 && buf[0] === 0x50 && buf[1] === 0x4b;
        } catch (e) {
            return false;
        }
    }

    function extractZipArchive(zipPath, destFolder) {
        let cp = null;
        let osMod = null;
        try {
            const nodeRequire = typeof root.require === 'function' ? root.require : (typeof require === 'function' ? require : null);
            if (!nodeRequire) throw new Error('Node child_process unavailable');
            cp = nodeRequire('child_process');
            osMod = nodeRequire('os');
        } catch (eReq) {
            throw new Error('Archive extraction unavailable');
        }

        const isWin = osMod.platform() === 'win32';
        return new Promise(function (resolve, reject) {
            if (isWin) {
                const escZip = String(zipPath).replace(/'/g, "''");
                const escDest = String(destFolder).replace(/'/g, "''");
                const cmd = "Expand-Archive -LiteralPath '" + escZip + "' -DestinationPath '" + escDest + "' -Force";
                cp.execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], function (err) {
                    if (err) reject(err);
                    else resolve(destFolder);
                });
            } else {
                cp.execFile('unzip', ['-o', zipPath, '-d', destFolder], function (err) {
                    if (err) reject(err);
                    else resolve(destFolder);
                });
            }
        });
    }

    async function downloadAndExtractPack(zipUrl, destFolder, onProgress) {
        const net = getNodeNet();
        if (!net) throw new Error('Node file system unavailable');
        if (!zipUrl || String(zipUrl).indexOf('http') !== 0) throw new Error('Enter a valid HTTP/HTTPS ZIP URL');
        if (!destFolder) throw new Error('Destination folder unavailable');

        let osMod = null;
        try {
            const nodeRequire = typeof root.require === 'function' ? root.require : (typeof require === 'function' ? require : null);
            osMod = nodeRequire ? nodeRequire('os') : null;
        } catch (e) {}

        ensureDirSync(net.fs, net.path, destFolder);
        const tmpDir = osMod && typeof osMod.tmpdir === 'function' ? osMod.tmpdir() : destFolder;
        const zipPath = net.path.join(tmpDir, 'arkagraph-sfx-pack-' + Date.now() + '.zip');

        try {
            await downloadZipWithProgress(net, zipUrl, zipPath, 8, onProgress);
            if (!isValidZipSignature(net.fs, zipPath)) {
                throw new Error('URL did not return a valid ZIP archive');
            }
            if (typeof onProgress === 'function') {
                onProgress({ extracting: true, pct: 100 });
            }
            await extractZipArchive(zipPath, destFolder);
            return destFolder;
        } finally {
            try { if (net.fs.existsSync(zipPath)) net.fs.unlinkSync(zipPath); } catch (eClean) {}
        }
    }

    async function fetchPackCatalog(manifestUrl, fallbackPacks) {
        const defaults = Array.isArray(fallbackPacks) ? fallbackPacks : [];
        if (!manifestUrl) return defaults;
        try {
            const data = await httpGetJsonNode(manifestUrl, 4);
            if (data && Array.isArray(data.packs) && data.packs.length > 0) {
                return data.packs.filter(function (p) {
                    return p && typeof p.id === 'string' && typeof p.downloadUrl === 'string';
                });
            }
        } catch (e) {}
        return defaults;
    }

    root.ArkaGraphSfxApi = {
        ALLOWED_EXTS: Object.keys(ALLOWED_EXTS),
        formatDurationMs: formatDurationMs,
        normalizeOpenverseResults: normalizeOpenverseResults,
        normalizeSoundzaSamples: normalizeSoundzaSamples,
        loadSavedOnlinePool: loadSavedOnlinePool,
        searchOpenverse: searchOpenverse,
        downloadToCache: downloadToCache,
        downloadAndExtractPack: downloadAndExtractPack,
        fetchPackCatalog: fetchPackCatalog
    };
})(typeof window !== 'undefined' ? window : globalThis);
