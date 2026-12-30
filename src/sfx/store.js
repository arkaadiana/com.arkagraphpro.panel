(function (root) {
    'use strict';

    const SUPPORTED_EXTS = ['.wav', '.mp3', '.aif', '.aiff', '.m4a'];
    const SFX_PACK_CONFIG = {
        id: '4rrka-motion-supply-vol1',
        name: '4Rrka Motion Supply (Vol 1)',
        shortName: 'Vol 1',
        sizeLabel: '23 MB',
        folderName: '4Rrka-Motion-Supply',
        downloadUrl: 'https://github.com/arkaadiana/com.arkagraphpro.panel/releases/download/sfx-v1.0.0/4Rrka-Motion-Supply.zip',
        releasePageUrl: 'https://github.com/arkaadiana/com.arkagraphpro.panel/releases/tag/sfx-v1.0.0',
        manifestUrl: 'https://raw.githubusercontent.com/arkaadiana/com.arkagraphpro.panel/pro-features/sfx-packs.json'
    };
    const DEFAULT_PREFS = {
        source: 'local',
        localFolder: '',
        localFolders: [],
        directoryCleared: false,
        packUrl: '',
        dropMode: 'cti',
        consolidateFootage: true,
        volume: 0.8,
        favorites: [],
        recent: [],
        seenPackIds: []
    };
    const MAX_RECENT = 60;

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
                os: nodeRequire('os'),
                cp: nodeRequire('child_process')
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

    function getCacheDir() {
        const node = getNodeModules();
        if (!node) return '';
        if (root.ArkaGraphVaultConfig && typeof root.ArkaGraphVaultConfig.resolveRootPath === 'function') {
            const vaultRoot = root.ArkaGraphVaultConfig.resolveRootPath();
            if (vaultRoot) {
                return node.path.join(vaultRoot, '_sfx_cache');
            }
        }
        let userData = '';
        try {
            if (root.AG && root.AG.csInterface && typeof root.SystemPath !== 'undefined') {
                userData = root.AG.csInterface.getSystemPath(root.SystemPath.USER_DATA);
            } else if (typeof root.CSInterface === 'function' && typeof root.SystemPath !== 'undefined') {
                userData = (new root.CSInterface()).getSystemPath(root.SystemPath.USER_DATA);
            }
        } catch (e) {}
        if (!userData && node.os && typeof node.os.homedir === 'function') {
            userData = node.os.homedir();
        }
        return userData ? node.path.join(userData, 'ArkaGraph', 'sfx-cache') : '';
    }

    function isSupportedAudioExt(filePathOrExt) {
        const str = String(filePathOrExt || '').trim().toLowerCase();
        if (!str) return false;
        const dotIdx = str.lastIndexOf('.');
        const ext = dotIdx !== -1 ? str.slice(dotIdx) : ('.' + str);
        return SUPPORTED_EXTS.indexOf(ext) !== -1;
    }

    function normalizeEntry(item) {
        if (!item || typeof item !== 'object' || !item.id) return null;
        return {
            id: String(item.id),
            name: String(item.name || item.id),
            category: String(item.category || 'General'),
            folderPath: String(item.folderPath || ''),
            folderParts: Array.isArray(item.folderParts) ? item.folderParts.map(String) : [],
            ext: String(item.ext || 'mp3').toLowerCase(),
            sizeBytes: Number(item.sizeBytes) || 0,
            durationMs: Number(item.durationMs) || 0,
            durationLabel: String(item.durationLabel || ''),
            filePath: String(item.filePath || ''),
            previewUrl: String(item.previewUrl || ''),
            source: item.source === 'online' ? 'online' : 'local',
            creator: String(item.creator || '')
        };
    }

    function normalizePathKey(p) {
        return String(p || '').trim().replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase();
    }

    function mergePrefs(raw) {
        const merged = clone(DEFAULT_PREFS);
        if (!raw || typeof raw !== 'object') return merged;
        if (raw.source === 'local' || raw.source === 'online') merged.source = raw.source;
        if (typeof raw.localFolder === 'string') merged.localFolder = raw.localFolder.trim();
        const folderList = [];
        const seenFolders = {};
        const addCleanFolder = function (f) {
            const s = typeof f === 'string' ? f.trim() : '';
            if (!s) return;
            const k = normalizePathKey(s);
            if (!k || seenFolders[k]) return;
            seenFolders[k] = true;
            folderList.push(s);
        };
        if (Array.isArray(raw.localFolders)) {
            raw.localFolders.forEach(addCleanFolder);
        }
        if (folderList.length === 0 && merged.localFolder) {
            addCleanFolder(merged.localFolder);
        }
        merged.localFolders = folderList;
        merged.localFolder = folderList[0] || '';
        if (typeof raw.directoryCleared === 'boolean') merged.directoryCleared = raw.directoryCleared;
        if (typeof raw.packUrl === 'string') merged.packUrl = raw.packUrl.trim();
        if (raw.dropMode === 'cti' || raw.dropMode === 'markers' || raw.dropMode === 'project') {
            merged.dropMode = raw.dropMode;
        }
        if (typeof raw.consolidateFootage === 'boolean') merged.consolidateFootage = raw.consolidateFootage;
        const vol = Number(raw.volume);
        if (Number.isFinite(vol) && vol >= 0 && vol <= 1) merged.volume = vol;
        if (Array.isArray(raw.favorites)) {
            merged.favorites = raw.favorites.map(normalizeEntry).filter(Boolean);
        }
        if (Array.isArray(raw.recent)) {
            merged.recent = raw.recent.map(normalizeEntry).filter(Boolean).slice(0, MAX_RECENT);
        }
        const seenIds = {};
        const cleanSeen = [];
        if (Array.isArray(raw.seenPackIds)) {
            raw.seenPackIds.forEach(function (id) {
                const s = String(id || '').trim();
                if (!s || seenIds[s]) return;
                seenIds[s] = true;
                cleanSeen.push(s);
            });
        }
        merged.seenPackIds = cleanSeen;
        return merged;
    }

    function loadPrefs() {
        const storage = root.ArkaGraphStorageHelper;
        if (!storage || typeof storage.read !== 'function') {
            return clone(DEFAULT_PREFS);
        }
        return mergePrefs(storage.read(['sfx'], DEFAULT_PREFS));
    }

    function savePrefs(patch) {
        const current = loadPrefs();
        const next = mergePrefs(Object.assign({}, current, patch || {}));
        const storage = root.ArkaGraphStorageHelper;
        if (storage && typeof storage.write === 'function') {
            storage.write(['sfx'], next);
        }
        return next;
    }

    function scanLocalSfx(folderPath) {
        const node = getNodeModules();
        if (!node || !folderPath || !node.fs.existsSync(folderPath)) return [];
        const results = [];
        const fs = node.fs;
        const path = node.path;

        function walk(dir, depth) {
            if (depth > 8) return;
            let entries = [];
            try {
                entries = fs.readdirSync(dir, { withFileTypes: true });
            } catch (e) {
                return;
            }
            for (let i = 0; i < entries.length; i++) {
                const ent = entries[i];
                if (!ent || !ent.name || ent.name.charAt(0) === '.' || ent.name === '_sfx_cache') continue;
                const fullPath = path.join(dir, ent.name);
                if (ent.isDirectory()) {
                    walk(fullPath, depth + 1);
                } else if (ent.isFile() && isSupportedAudioExt(ent.name)) {
                    let sizeBytes = 0;
                    try { sizeBytes = fs.statSync(fullPath).size; } catch (eStat) {}
                    const extDot = ent.name.lastIndexOf('.');
                    const ext = extDot !== -1 ? ent.name.slice(extDot + 1).toLowerCase() : '';
                    const baseName = extDot !== -1 ? ent.name.slice(0, extDot) : ent.name;
                    const parentDir = path.dirname(fullPath);
                    const relDir = path.relative(path.resolve(folderPath), path.resolve(parentDir));
                    const parts = (!relDir || relDir === '.' || relDir.indexOf('..') === 0)
                        ? []
                        : relDir.split(/[\\/]+/).filter(Boolean);
                    if (parts.length >= 2 && parts[0] === parts[1]) {
                        parts.shift();
                    }
                    const rawCat = parts.length > 0 ? parts[parts.length - 1] : 'General';
                    const category = formatCategoryName(rawCat);
                    const relFolderPath = parts.length > 0 ? parts.join('/') : 'General';
                    results.push({
                        id: 'local:' + fullPath.replace(/\\/g, '/').toLowerCase(),
                        name: baseName,
                        category: category || 'General',
                        folderPath: relFolderPath,
                        folderParts: parts,
                        ext: ext,
                        sizeBytes: sizeBytes,
                        durationMs: 0,
                        durationLabel: '',
                        filePath: fullPath,
                        previewUrl: '',
                        source: 'local',
                        creator: ''
                    });
                }
            }
        }

        walk(folderPath, 0);

        const byTop = {};
        for (let i = 0; i < results.length; i++) {
            const p = results[i].folderParts;
            if (p && p.length > 0) {
                if (!byTop[p[0]]) byTop[p[0]] = [];
                byTop[p[0]].push(results[i]);
            }
        }
        Object.keys(byTop).forEach(function (topKey) {
            const group = byTop[topKey];
            while (group.length > 0) {
                let canUnwrap = true;
                let singleMid = '';
                for (let j = 0; j < group.length; j++) {
                    const parts = group[j].folderParts;
                    if (parts.length < 3) {
                        canUnwrap = false;
                        break;
                    }
                    if (!singleMid) {
                        singleMid = parts[1];
                    } else if (parts[1] !== singleMid) {
                        canUnwrap = false;
                        break;
                    }
                }
                if (!canUnwrap || !singleMid) break;
                for (let j = 0; j < group.length; j++) {
                    group[j].folderParts.splice(1, 1);
                    group[j].folderPath = group[j].folderParts.join('/');
                }
            }
        });

        results.sort(function (a, b) {
            return a.name.localeCompare(b.name, undefined, { numeric: true });
        });
        return results;
    }

    function readCacheMetaMap(cacheDir) {
        const node = getNodeModules();
        if (!node || !cacheDir) return {};
        const metaPath = node.path.join(cacheDir, 'sfx-cache-meta.json');
        try {
            if (!node.fs.existsSync(metaPath)) return {};
            const parsed = JSON.parse(node.fs.readFileSync(metaPath, 'utf8'));
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function fileExistsNonEmpty(filePath) {
        const node = getNodeModules();
        if (!node || !filePath) return false;
        try {
            return node.fs.existsSync(filePath) && node.fs.statSync(filePath).size > 0;
        } catch (e) {
            return false;
        }
    }

    function saveCacheMetaEntry(cacheDir, cachedItem) {
        const node = getNodeModules();
        if (!node || !cacheDir || !cachedItem || !cachedItem.filePath) return;
        try {
            ensureDir(node.fs, node.path, cacheDir);
            const map = readCacheMetaMap(cacheDir);
            const key = node.path.basename(cachedItem.filePath);
            map[key] = {
                id: cachedItem.id,
                name: cachedItem.name,
                category: cachedItem.category || 'Cached',
                ext: cachedItem.ext,
                durationMs: cachedItem.durationMs || 0,
                durationLabel: cachedItem.durationLabel || '',
                previewUrl: cachedItem.previewUrl || '',
                creator: cachedItem.creator || ''
            };
            node.fs.writeFileSync(node.path.join(cacheDir, 'sfx-cache-meta.json'), JSON.stringify(map), 'utf8');
        } catch (e) {}
    }

    function scanCachedSfx(cacheDirOverride) {
        const node = getNodeModules();
        const dir = cacheDirOverride || getCacheDir();
        if (!node || !dir || !node.fs.existsSync(dir)) return [];
        const metaMap = readCacheMetaMap(dir);
        let entries = [];
        try {
            entries = node.fs.readdirSync(dir, { withFileTypes: true });
        } catch (e) {
            return [];
        }
        const out = [];
        for (let i = 0; i < entries.length; i++) {
            const ent = entries[i];
            if (!ent || !ent.isFile() || !isSupportedAudioExt(ent.name)) continue;
            const fullPath = node.path.join(dir, ent.name);
            let sizeBytes = 0;
            try { sizeBytes = node.fs.statSync(fullPath).size; } catch (eS) {}
            if (sizeBytes <= 0) continue;
            const extDot = ent.name.lastIndexOf('.');
            const ext = extDot !== -1 ? ent.name.slice(extDot + 1).toLowerCase() : '';
            const baseName = extDot !== -1 ? ent.name.slice(0, extDot) : ent.name;
            const meta = metaMap[ent.name] || {};
            out.push({
                id: meta.id || ('cached:' + ent.name.toLowerCase()),
                name: meta.name || baseName,
                category: meta.category || 'Cached',
                ext: meta.ext || ext,
                sizeBytes: sizeBytes,
                durationMs: Number(meta.durationMs) || 0,
                durationLabel: String(meta.durationLabel || ''),
                filePath: fullPath,
                previewUrl: String(meta.previewUrl || ''),
                source: 'online',
                creator: String(meta.creator || '')
            });
        }
        out.sort(function (a, b) {
            return a.name.localeCompare(b.name);
        });
        return out;
    }

    function toggleFavorite(item) {
        const normalized = normalizeEntry(item);
        if (!normalized) return loadPrefs();
        const prefs = loadPrefs();
        const favs = (prefs.favorites || []).slice();
        const idx = favs.findIndex(function (f) { return f.id === normalized.id; });
        if (idx !== -1) {
            favs.splice(idx, 1);
        } else {
            favs.unshift(normalized);
        }
        return savePrefs({ favorites: favs });
    }

    function recordRecent(item) {
        const normalized = normalizeEntry(item);
        if (!normalized) return loadPrefs();
        const prefs = loadPrefs();
        const recent = (prefs.recent || []).filter(function (r) { return r.id !== normalized.id; });
        recent.unshift(normalized);
        return savePrefs({ recent: recent.slice(0, MAX_RECENT) });
    }

    async function pickSfxFolder(currentPath, fallbackSelectFn) {
        try {
            if (root.cep && root.cep.fs && typeof root.cep.fs.showOpenDialogEx === 'function') {
                const res = root.cep.fs.showOpenDialogEx(false, true, 'Select Local SFX Folder', currentPath || '', []);
                if (res && res.err === 0 && Array.isArray(res.data) && res.data[0]) {
                    return res.data[0];
                }
                if (res && res.err === 0) return null;
            }
        } catch (eCep) {}
        if (typeof fallbackSelectFn === 'function') {
            const picked = await fallbackSelectFn('Select Local SFX Folder');
            if (picked && picked !== 'PREVIEW_MODE') return picked;
        }
        return null;
    }

    function formatCategoryName(rawName) {
        const str = String(rawName || '').trim();
        if (!str) return 'General';
        const cleaned = str.replace(/^\d+[_-]+/, '').replace(/_/g, ' ').trim();
        return cleaned || str;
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

    function getStarterPackDir() {
        const node = getNodeModules();
        if (!node) return '';
        const extRoot = getExtensionRoot();
        const candidates = [];
        if (extRoot) {
            candidates.push(node.path.join(extRoot, 'assets', 'sfx'));
            candidates.push(node.path.join(extRoot, 'src', 'assets', 'sfx'));
        }
        if (typeof process !== 'undefined' && typeof process.cwd === 'function') {
            candidates.push(node.path.join(process.cwd(), 'src', 'assets', 'sfx'));
            candidates.push(node.path.join(process.cwd(), 'dist', 'assets', 'sfx'));
        }
        for (let i = 0; i < candidates.length; i++) {
            if (candidates[i] && node.fs.existsSync(candidates[i])) {
                return candidates[i];
            }
        }
        return '';
    }

    function getPacksRootDir() {
        const node = getNodeModules();
        if (!node) return '';
        if (root.ArkaGraphVaultConfig && typeof root.ArkaGraphVaultConfig.resolveRootPath === 'function') {
            const vaultRoot = root.ArkaGraphVaultConfig.resolveRootPath();
            if (vaultRoot) {
                return node.path.join(vaultRoot, 'SFX');
            }
        }
        const home = (node.os && typeof node.os.homedir === 'function') ? node.os.homedir() : '';
        return home ? node.path.join(home, 'Documents', 'ArkaVault', 'SFX') : '';
    }

    function getDefaultPackInstallDir(folderName) {
        const node = getNodeModules();
        const packsRoot = getPacksRootDir();
        if (!node || !packsRoot) return '';
        return node.path.join(packsRoot, folderName || SFX_PACK_CONFIG.folderName);
    }

    function isInsidePacksRoot(targetPath) {
        const node = getNodeModules();
        const packsRoot = getPacksRootDir();
        if (!node || !packsRoot || !targetPath) return false;
        const resolvedRoot = node.path.resolve(packsRoot);
        const resolvedTarget = node.path.resolve(targetPath);
        if (resolvedRoot === resolvedTarget) return false;
        const prefix = resolvedRoot.slice(-1) === node.path.sep ? resolvedRoot : (resolvedRoot + node.path.sep);
        if (node.os && typeof node.os.platform === 'function' && node.os.platform() === 'win32') {
            return resolvedTarget.toLowerCase().indexOf(prefix.toLowerCase()) === 0;
        }
        return resolvedTarget.indexOf(prefix) === 0;
    }

    function rmDirRecursiveSync(fs, path, target) {
        if (!fs.existsSync(target)) return;
        const stat = fs.lstatSync(target);
        if (!stat.isDirectory()) {
            fs.unlinkSync(target);
            return;
        }
        const entries = fs.readdirSync(target);
        for (let i = 0; i < entries.length; i++) {
            rmDirRecursiveSync(fs, path, path.join(target, entries[i]));
        }
        fs.rmdirSync(target);
    }

    function removeSfxFolder(targetPath) {
        const node = getNodeModules();
        if (!node || !targetPath || !isInsidePacksRoot(targetPath)) return false;
        try {
            if (!node.fs.existsSync(targetPath)) return false;
            if (typeof node.fs.rmSync === 'function') {
                node.fs.rmSync(targetPath, { recursive: true, force: true });
            } else {
                rmDirRecursiveSync(node.fs, node.path, targetPath);
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    function addLocalFolder(folderPath) {
        const clean = String(folderPath || '').trim();
        if (!clean) return loadPrefs();
        const packsRoot = getPacksRootDir();
        if (packsRoot && normalizePathKey(clean) === normalizePathKey(packsRoot)) {
            return savePrefs({ directoryCleared: false });
        }
        const prefs = loadPrefs();
        const list = (prefs.localFolders || []).slice();
        const targetKey = normalizePathKey(clean);
        const exists = list.some(function (f) { return normalizePathKey(f) === targetKey; });
        if (!exists) {
            list.push(clean);
        }
        return savePrefs({
            localFolder: list[0] || '',
            localFolders: list,
            directoryCleared: false
        });
    }

    function removeLocalFolder(folderPath) {
        const prefs = loadPrefs();
        const targetKey = normalizePathKey(folderPath);
        const nextList = (prefs.localFolders || []).filter(function (f) {
            return normalizePathKey(f) !== targetKey;
        });
        return savePrefs({
            localFolder: nextList[0] || '',
            localFolders: nextList
        });
    }

    function listInstalledPackDirs() {
        const node = getNodeModules();
        const packsRoot = getPacksRootDir();
        if (!node || !packsRoot || !node.fs.existsSync(packsRoot)) return [];
        let entries = [];
        try {
            entries = node.fs.readdirSync(packsRoot, { withFileTypes: true });
        } catch (e) {
            return [];
        }
        const out = [];
        for (let i = 0; i < entries.length; i++) {
            const ent = entries[i];
            if (!ent || !ent.isDirectory() || !ent.name || ent.name.charAt(0) === '.' || ent.name === '_sfx_cache') continue;
            out.push({
                name: ent.name,
                fullPath: node.path.join(packsRoot, ent.name)
            });
        }
        return out;
    }

    function removeAllPacksFromRoot() {
        const dirs = listInstalledPackDirs();
        let removed = 0;
        for (let i = 0; i < dirs.length; i++) {
            if (removeSfxFolder(dirs[i].fullPath)) {
                removed++;
            }
        }
        return removed;
    }

    function isPackInstalled(folderName) {
        const node = getNodeModules();
        const dir = getDefaultPackInstallDir(folderName);
        if (!node || !dir || !node.fs.existsSync(dir)) return false;
        return scanLocalSfx(dir).length > 0;
    }

    function revealFolder(targetPath) {
        const node = getNodeModules();
        if (!node || !targetPath) return false;
        try {
            ensureDir(node.fs, node.path, targetPath);
            const platform = node.os.platform();
            if (platform === 'win32') {
                node.cp.spawn('explorer.exe', [node.path.normalize(targetPath)], { detached: true, stdio: 'ignore' });
            } else if (platform === 'darwin') {
                node.cp.spawn('open', [targetPath], { detached: true, stdio: 'ignore' });
            } else {
                node.cp.spawn('xdg-open', [targetPath], { detached: true, stdio: 'ignore' });
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    function detectNewPacks(packs, seenPackIds) {
        const list = Array.isArray(packs) ? packs : [];
        const seenMap = {};
        if (Array.isArray(seenPackIds)) {
            seenPackIds.forEach(function (id) {
                const s = String(id || '').trim();
                if (s) seenMap[s] = true;
            });
        }
        return list.filter(function (p) {
            return !!(p && p.id && !p.installed && !seenMap[p.id]);
        });
    }

    root.ArkaGraphSfxStore = {
        SUPPORTED_EXTS: SUPPORTED_EXTS.slice(),
        SFX_PACK_CONFIG: clone(SFX_PACK_CONFIG),
        DEFAULT_PREFS: clone(DEFAULT_PREFS),
        loadPrefs: loadPrefs,
        savePrefs: savePrefs,
        addLocalFolder: addLocalFolder,
        removeLocalFolder: removeLocalFolder,
        getCacheDir: getCacheDir,
        getStarterPackDir: getStarterPackDir,
        getPacksRootDir: getPacksRootDir,
        getDefaultPackInstallDir: getDefaultPackInstallDir,
        isPackInstalled: isPackInstalled,
        isInsidePacksRoot: isInsidePacksRoot,
        listInstalledPackDirs: listInstalledPackDirs,
        removeSfxFolder: removeSfxFolder,
        removeAllPacksFromRoot: removeAllPacksFromRoot,
        formatCategoryName: formatCategoryName,
        isSupportedAudioExt: isSupportedAudioExt,
        scanLocalSfx: scanLocalSfx,
        scanCachedSfx: scanCachedSfx,
        detectNewPacks: detectNewPacks,
        saveCacheMetaEntry: saveCacheMetaEntry,
        fileExistsNonEmpty: fileExistsNonEmpty,
        toggleFavorite: toggleFavorite,
        recordRecent: recordRecent,
        pickSfxFolder: pickSfxFolder,
        revealFolder: revealFolder
    };
})(typeof window !== 'undefined' ? window : globalThis);
