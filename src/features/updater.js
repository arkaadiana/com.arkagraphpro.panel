(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    const UPDATE_CONFIG = {
        fallbackVersion: '3.0.0',
        manifestUrl: 'https://raw.githubusercontent.com/arkaadiana/com.arkagraphpro.panel/pro-features/update-manifest.json',
        releasesApiUrl: 'https://api.github.com/repos/arkaadiana/com.arkagraphpro.panel/releases?per_page=8',
        releasePageUrl: 'https://github.com/arkaadiana/com.arkagraphpro.panel/releases'
    };

    const updaterState = {
        initialized: false,
        checking: false,
        installing: false,
        progressText: '',
        localVersion: '3.0.0',
        latest: null,
        hasUpdate: false,
        error: '',
        lastCheckedAt: 0
    };

    function getNodeModules() {
        try {
            const nodeRequire = typeof root.require === 'function' ? root.require : (typeof require === 'function' ? require : null);
            if (!nodeRequire) return null;
            return {
                fs: nodeRequire('fs'),
                path: nodeRequire('path'),
                os: nodeRequire('os'),
                http: nodeRequire('http'),
                https: nodeRequire('https'),
                cp: nodeRequire('child_process')
            };
        } catch (e) {
            return null;
        }
    }

    function normalizeVersion(raw) {
        return String(raw || '').trim().replace(/^v/i, '').split('-')[0].trim();
    }

    function compareSemver(a, b) {
        const pa = normalizeVersion(a).split('.').map(function (n) { return parseInt(n, 10) || 0; });
        const pb = normalizeVersion(b).split('.').map(function (n) { return parseInt(n, 10) || 0; });
        const len = Math.max(pa.length, pb.length, 3);
        for (let i = 0; i < len; i++) {
            const va = pa[i] || 0;
            const vb = pb[i] || 0;
            if (va > vb) return 1;
            if (va < vb) return -1;
        }
        return 0;
    }

    function getExtensionRoot() {
        try {
            if (AG.csInterface && typeof root.SystemPath !== 'undefined') {
                return AG.csInterface.getSystemPath(root.SystemPath.EXTENSION) || '';
            }
            if (typeof root.CSInterface === 'function' && typeof root.SystemPath !== 'undefined') {
                return (new root.CSInterface()).getSystemPath(root.SystemPath.EXTENSION) || '';
            }
        } catch (e) {}
        return '';
    }

    function getLocalVersion(nodeOverride, extRootOverride) {
        const node = nodeOverride || getNodeModules();
        const extRoot = typeof extRootOverride === 'string' ? extRootOverride : getExtensionRoot();
        if (node && extRoot) {
            try {
                const pkgPath = node.path.join(extRoot, 'package.json');
                if (node.fs.existsSync(pkgPath)) {
                    const pkg = JSON.parse(node.fs.readFileSync(pkgPath, 'utf8'));
                    if (pkg && pkg.version) return normalizeVersion(pkg.version);
                }
            } catch (ePkg) {}
            try {
                const xmlPath = node.path.join(extRoot, 'CSXS', 'manifest.xml');
                if (node.fs.existsSync(xmlPath)) {
                    const xml = node.fs.readFileSync(xmlPath, 'utf8');
                    const m = xml.match(/ExtensionBundleVersion="([^"]+)"/i);
                    if (m && m[1]) return normalizeVersion(m[1]);
                }
            } catch (eXml) {}
        }
        const pill = typeof document !== 'undefined' ? document.querySelector('.settings-version-pill') : null;
        if (pill && pill.textContent) {
            const clean = normalizeVersion(pill.textContent);
            if (clean) return clean;
        }
        return UPDATE_CONFIG.fallbackVersion;
    }

    function inspectEnvironment(nodeOverride, extRootOverride) {
        const node = nodeOverride || getNodeModules();
        const extRoot = typeof extRootOverride === 'string' ? extRootOverride : getExtensionRoot();
        if (!node) {
            return { hasNode: false, extRoot: extRoot, isDevRepo: false, canWriteExt: false };
        }
        let isDevRepo = false;
        let canWriteExt = false;
        if (extRoot && node.fs.existsSync(extRoot)) {
            try {
                isDevRepo = node.fs.existsSync(node.path.join(extRoot, '.git'));
            } catch (eGit) {}
            if (!isDevRepo) {
                const probePath = node.path.join(extRoot, '.ag_write_probe_' + Date.now());
                try {
                    node.fs.writeFileSync(probePath, '1', 'utf8');
                    node.fs.unlinkSync(probePath);
                    canWriteExt = true;
                } catch (eProbe) {
                    canWriteExt = false;
                }
            }
        }
        return {
            hasNode: true,
            extRoot: extRoot,
            isDevRepo: isDevRepo,
            canWriteExt: canWriteExt
        };
    }

    function httpGetJson(node, url, redirectsLeft) {
        const remaining = typeof redirectsLeft === 'number' ? redirectsLeft : 4;
        return new Promise(function (resolve, reject) {
            if (!node) {
                reject(new Error('Network unavailable'));
                return;
            }
            const client = url.indexOf('https://') === 0 ? node.https : node.http;
            const req = client.get(url, {
                headers: {
                    'User-Agent': 'ArkaGraph/3.0 (After Effects CEP)',
                    'Accept': 'application/json'
                }
            }, function (res) {
                if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && remaining > 0) {
                    res.resume();
                    let nextUrl = res.headers.location;
                    if (nextUrl.indexOf('http') !== 0) {
                        const base = new URL(url);
                        nextUrl = base.origin + nextUrl;
                    }
                    httpGetJson(node, nextUrl, remaining - 1).then(resolve, reject);
                    return;
                }
                if (res.statusCode < 200 || res.statusCode >= 300) {
                    res.resume();
                    reject(new Error('HTTP ' + res.statusCode));
                    return;
                }
                let raw = '';
                res.setEncoding('utf8');
                res.on('data', function (chunk) { raw += chunk; });
                res.on('end', function () {
                    try {
                        resolve(JSON.parse(raw));
                    } catch (errJson) {
                        reject(errJson);
                    }
                });
            });
            req.setTimeout(7000, function () {
                req.destroy(new Error('Timeout'));
            });
            req.on('error', reject);
        });
    }

    function pickLatestRelease(releasesArray) {
        if (!Array.isArray(releasesArray)) return null;
        let best = null;
        for (let i = 0; i < releasesArray.length; i++) {
            const rel = releasesArray[i];
            if (!rel || rel.draft || rel.prerelease) continue;
            const tag = String(rel.tag_name || '').trim();
            if (!tag || /^sfx-/i.test(tag)) continue;
            const ver = normalizeVersion(tag);
            if (!/^\d+\.\d+/.test(ver)) continue;
            const assets = Array.isArray(rel.assets) ? rel.assets : [];
            const zipAsset = assets.find(function (a) {
                return a && typeof a.browser_download_url === 'string' && /\.zip$/i.test(a.name || '');
            }) || null;
            const candidate = {
                version: ver,
                tag: tag,
                publishedAt: rel.published_at ? String(rel.published_at).slice(0, 10) : '',
                notes: String(rel.body || ('ArkaGraph Pro ' + tag)).trim(),
                zipUrl: zipAsset ? zipAsset.browser_download_url : '',
                sizeBytes: zipAsset ? (Number(zipAsset.size) || 0) : 0,
                releasePageUrl: rel.html_url || UPDATE_CONFIG.releasePageUrl
            };
            if (!best || compareSemver(candidate.version, best.version) > 0) {
                best = candidate;
            }
        }
        return best;
    }

    function downloadZipWithProgress(node, url, zipPath, redirectsLeft, onProgress) {
        const remaining = typeof redirectsLeft === 'number' ? redirectsLeft : 8;
        return new Promise(function (resolve, reject) {
            const client = url.indexOf('https://') === 0 ? node.https : node.http;
            const req = client.get(url, {
                headers: {
                    'User-Agent': 'ArkaGraph/3.0 (After Effects CEP)',
                    'Accept': '*/*'
                }
            }, function (res) {
                if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && remaining > 0) {
                    res.resume();
                    let nextUrl = res.headers.location;
                    if (nextUrl.indexOf('http') !== 0) {
                        const base = new URL(url);
                        nextUrl = base.origin + nextUrl;
                    }
                    downloadZipWithProgress(node, nextUrl, zipPath, remaining - 1, onProgress).then(resolve, reject);
                    return;
                }
                if (res.statusCode < 200 || res.statusCode >= 300) {
                    res.resume();
                    reject(new Error('HTTP ' + res.statusCode));
                    return;
                }
                const totalBytes = parseInt(res.headers['content-length'] || '0', 10) || 0;
                let receivedBytes = 0;
                const tmpPath = zipPath + '.part';
                const stream = node.fs.createWriteStream(tmpPath);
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
                            if (node.fs.existsSync(zipPath)) node.fs.unlinkSync(zipPath);
                            node.fs.renameSync(tmpPath, zipPath);
                            resolve(zipPath);
                        } catch (eRename) {
                            reject(eRename);
                        }
                    });
                });
                stream.on('error', function (errStream) {
                    try { if (node.fs.existsSync(tmpPath)) node.fs.unlinkSync(tmpPath); } catch (eDel) {}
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

    function extractZipToDir(node, zipPath, destDir) {
        if (!node.fs.existsSync(destDir)) {
            node.fs.mkdirSync(destDir, { recursive: true });
        }
        const isWin = node.os.platform() === 'win32';
        return new Promise(function (resolve, reject) {
            if (isWin) {
                const escZip = String(zipPath).replace(/'/g, "''");
                const escDest = String(destDir).replace(/'/g, "''");
                const cmd = "Expand-Archive -LiteralPath '" + escZip + "' -DestinationPath '" + escDest + "' -Force";
                node.cp.execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], function (err) {
                    if (err) reject(err);
                    else resolve(destDir);
                });
            } else {
                node.cp.execFile('unzip', ['-o', zipPath, '-d', destDir], function (err) {
                    if (err) reject(err);
                    else resolve(destDir);
                });
            }
        });
    }

    function resolvePayloadRoot(fs, path, stageDir) {
        if (fs.existsSync(path.join(stageDir, 'CSXS', 'manifest.xml'))) {
            return stageDir;
        }
        const entries = fs.readdirSync(stageDir, { withFileTypes: true }).filter(function (e) {
            return e && e.isDirectory() && e.name.charAt(0) !== '.' && e.name !== '__MACOSX';
        });
        if (entries.length === 1) {
            const inner = path.join(stageDir, entries[0].name);
            if (fs.existsSync(path.join(inner, 'CSXS', 'manifest.xml'))) {
                return inner;
            }
        }
        return null;
    }

    function revealFile(node, filePath) {
        if (!node || !filePath) return;
        try {
            const platform = node.os.platform();
            if (platform === 'win32') {
                node.cp.spawn('explorer.exe', ['/select,' + node.path.normalize(filePath)], { detached: true, stdio: 'ignore' });
            } else if (platform === 'darwin') {
                node.cp.spawn('open', ['-R', filePath], { detached: true, stdio: 'ignore' });
            } else {
                node.cp.spawn('xdg-open', [node.path.dirname(filePath)], { detached: true, stdio: 'ignore' });
            }
        } catch (e) {}
    }

    function syncUpdateUI() {
        const localVer = updaterState.localVersion || getLocalVersion();
        const latestVer = updaterState.latest ? updaterState.latest.version : '';
        const pill = typeof document !== 'undefined' ? document.querySelector('.settings-version-pill') : null;
        if (pill) pill.textContent = 'v' + localVer;

        const headerBtn = typeof document !== 'undefined' ? document.getElementById('btn-header-update') : null;
        const headerLbl = typeof document !== 'undefined' ? document.getElementById('btn-header-update-label') : null;
        if (headerBtn) {
            headerBtn.classList.toggle('hidden', !updaterState.hasUpdate);
            if (updaterState.hasUpdate) {
                headerBtn.title = 'Update Available: v' + latestVer + ' (Click to install)';
            }
        }
        if (headerLbl && latestVer) {
            headerLbl.textContent = 'v' + latestVer;
        }

        const statusEl = typeof document !== 'undefined' ? document.getElementById('settings-update-status') : null;
        const checkBtn = typeof document !== 'undefined' ? document.getElementById('btn-check-updates') : null;
        const installBtn = typeof document !== 'undefined' ? document.getElementById('btn-install-update') : null;
        if (statusEl) {
            if (updaterState.checking) {
                statusEl.textContent = 'Checking for updates...';
                statusEl.className = 'settings-toggle-text';
            } else if (updaterState.installing) {
                statusEl.textContent = updaterState.progressText || 'Downloading update...';
                statusEl.className = 'settings-toggle-text';
            } else if (updaterState.hasUpdate && updaterState.latest) {
                statusEl.textContent = 'New update v' + updaterState.latest.version + ' available (current v' + localVer + ')';
                statusEl.className = 'settings-toggle-text is-update-available';
            } else if (updaterState.error) {
                statusEl.textContent = 'Update check failed: ' + updaterState.error;
                statusEl.className = 'settings-toggle-text';
            } else if (updaterState.lastCheckedAt > 0) {
                statusEl.textContent = 'Up to date (v' + localVer + ')';
                statusEl.className = 'settings-toggle-text';
            } else {
                statusEl.textContent = 'Installed version v' + localVer;
                statusEl.className = 'settings-toggle-text';
            }
        }
        if (checkBtn) {
            checkBtn.disabled = updaterState.checking || updaterState.installing;
            checkBtn.textContent = updaterState.checking ? 'Checking...' : 'Check Updates';
        }
        if (installBtn) {
            installBtn.classList.toggle('hidden', !updaterState.hasUpdate);
            installBtn.disabled = updaterState.installing;
            installBtn.textContent = updaterState.installing ? 'Updating...' : 'Update Now';
        }
    }

    async function checkForUpdates(opts) {
        const silent = !!(opts && opts.silent);
        if (updaterState.checking || updaterState.installing) return updaterState;
        const node = getNodeModules();
        updaterState.localVersion = getLocalVersion(node);
        updaterState.checking = true;
        updaterState.error = '';
        syncUpdateUI();

        try {
            let candidate = null;
            try {
                const manifest = await httpGetJson(node, UPDATE_CONFIG.manifestUrl, 4);
                if (manifest && manifest.version) {
                    candidate = {
                        version: normalizeVersion(manifest.version),
                        tag: manifest.tag || ('v' + normalizeVersion(manifest.version)),
                        publishedAt: manifest.publishedAt || '',
                        notes: String(manifest.notes || '').trim(),
                        zipUrl: manifest.zipUrl || '',
                        sizeBytes: 0,
                        releasePageUrl: manifest.releasePageUrl || UPDATE_CONFIG.releasePageUrl
                    };
                }
            } catch (eManifest) {}

            if (!silent || !candidate) {
                try {
                    const releases = await httpGetJson(node, UPDATE_CONFIG.releasesApiUrl, 4);
                    const apiLatest = pickLatestRelease(releases);
                    if (apiLatest && (!candidate || compareSemver(apiLatest.version, candidate.version) > 0)) {
                        candidate = apiLatest;
                    }
                } catch (eApi) {
                    if (!candidate) throw eApi;
                }
            }

            updaterState.latest = candidate;
            updaterState.hasUpdate = !!(candidate && compareSemver(candidate.version, updaterState.localVersion) > 0);
            updaterState.lastCheckedAt = Date.now();
            updaterState.checking = false;
            syncUpdateUI();

            if (!silent && typeof AG.setStatus === 'function') {
                if (updaterState.hasUpdate) {
                    AG.setStatus('UPDATE V' + candidate.version + ' AVAILABLE', 'ok');
                } else {
                    AG.setStatus('ARKAGRAPH IS UP TO DATE (V' + updaterState.localVersion + ') \u2713', 'ok');
                }
            }
        } catch (err) {
            updaterState.checking = false;
            updaterState.error = err && err.message ? err.message : 'Network error';
            syncUpdateUI();
            if (!silent && typeof AG.setStatus === 'function') {
                AG.setStatus(('UPDATE CHECK ERROR: ' + updaterState.error).toUpperCase(), 'err');
            }
        }
        return updaterState;
    }

    async function installUpdate(releaseInfo, onProgress) {
        const node = getNodeModules();
        if (!node) throw new Error('Node runtime unavailable');
        const info = releaseInfo || updaterState.latest;
        if (!info || !info.zipUrl) {
            throw new Error('Release package URL not found');
        }

        const env = inspectEnvironment(node);
        const canReplaceInPlace = !!(env.hasNode && !env.isDevRepo && env.canWriteExt && env.extRoot);
        const targetZipName = 'ArkaGraph_Pro_v' + normalizeVersion(info.version) + '.zip';

        if (!canReplaceInPlace) {
            const dlDir = node.path.join(node.os.homedir(), 'Downloads');
            if (!node.fs.existsSync(dlDir)) node.fs.mkdirSync(dlDir, { recursive: true });
            const outZip = node.path.join(dlDir, targetZipName);
            await downloadZipWithProgress(node, info.zipUrl, outZip, 8, onProgress);
            if (!isValidZipSignature(node.fs, outZip)) {
                throw new Error('Downloaded file is not a valid ZIP');
            }
            revealFile(node, outZip);
            return { mode: 'downloaded', path: outZip, reason: env.isDevRepo ? 'dev_repo' : 'readonly_dir' };
        }

        const tmpZip = node.path.join(node.os.tmpdir(), 'arkagraph-upd-' + Date.now() + '.zip');
        const stageDir = node.path.join(node.os.tmpdir(), 'arkagraph-upd-stage-' + Date.now());
        try {
            await downloadZipWithProgress(node, info.zipUrl, tmpZip, 8, onProgress);
            if (!isValidZipSignature(node.fs, tmpZip)) {
                throw new Error('Downloaded file is not a valid ZIP');
            }
            if (typeof onProgress === 'function') {
                onProgress({ extracting: true, pct: 100 });
            }
            await extractZipToDir(node, tmpZip, stageDir);
            const payloadRoot = resolvePayloadRoot(node.fs, node.path, stageDir);
            if (!payloadRoot) {
                throw new Error('Invalid ArkaGraph extension archive');
            }

            const copyItems = ['dist', 'host', 'CSXS', 'package.json', 'sfx-packs.json', 'update-manifest.json'];
            for (let i = 0; i < copyItems.length; i++) {
                const rel = copyItems[i];
                const srcItem = node.path.join(payloadRoot, rel);
                const dstItem = node.path.join(env.extRoot, rel);
                if (!node.fs.existsSync(srcItem)) continue;
                node.fs.cpSync(srcItem, dstItem, { recursive: true, force: true });
            }
            return { mode: 'in_place', path: env.extRoot };
        } finally {
            try { if (node.fs.existsSync(tmpZip)) node.fs.unlinkSync(tmpZip); } catch (eZ) {}
            try { if (node.fs.existsSync(stageDir)) node.fs.rmSync(stageDir, { recursive: true, force: true }); } catch (eS) {}
        }
    }

    function openUpdateModal() {
        const backdrop = document.getElementById('vault-dialog-backdrop');
        const dialog = document.getElementById('vault-dialog');
        if (!backdrop || !dialog) return;

        const closeIcon = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        const env = inspectEnvironment();
        const latest = updaterState.latest;
        const localVer = updaterState.localVersion || getLocalVersion();
        const canInPlace = !!(env.hasNode && !env.isDevRepo && env.canWriteExt);
        const notesText = latest && latest.notes ? latest.notes.slice(0, 320) : 'Includes the latest fixes and improvements.';
        const modeDesc = canInPlace
            ? 'Direct in-place update in your user CEP folder, followed by automatic panel reload.'
            : (env.isDevRepo
                ? 'Development workspace (.git) detected. ZIP will be saved cleanly to Downloads.'
                : 'System CEP folder requires Admin rights. ZIP will be saved to Downloads for manual install.');

        dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">ArkaGraph Update</div>' +
                    '<div class="dialog-description">v' + localVer + (latest ? (' \u2192 v' + latest.version) : '') + '</div>' +
                '</div>' +
                '<button id="ag-upd-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + closeIcon + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<div class="ag-upd-notes-box" id="ag-upd-notes"></div>' +
                '<div class="ag-upd-mode-note" id="ag-upd-mode-note"></div>' +
                '<div class="dialog-message" id="ag-upd-progress"></div>' +
            '</div>' +
            '<div class="dialog-actions">' +
                '<button id="ag-upd-open-link" class="dialog-btn ghost" type="button">Release \u2197</button>' +
                '<button id="ag-upd-cancel" class="dialog-btn ghost" type="button">Close</button>' +
                '<button id="ag-upd-confirm" class="dialog-btn accent" type="button">' + (canInPlace ? 'Update &amp; Reload' : 'Download ZIP') + '</button>' +
            '</div>';

        document.getElementById('ag-upd-notes').textContent = notesText;
        document.getElementById('ag-upd-mode-note').textContent = modeDesc;

        const progEl = document.getElementById('ag-upd-progress');
        const confirmBtn = document.getElementById('ag-upd-confirm');
        const cancelBtn = document.getElementById('ag-upd-cancel');
        const linkBtn = document.getElementById('ag-upd-open-link');

        if (!latest || !latest.zipUrl) {
            confirmBtn.disabled = true;
            progEl.textContent = 'No downloadable .zip asset attached on this release. Open Release page instead.';
            progEl.className = 'dialog-message warn';
        }

        function closeModal() {
            if (updaterState.installing) return;
            backdrop.classList.add('hidden');
            dialog.innerHTML = '';
        }

        document.getElementById('ag-upd-close').onclick = closeModal;
        cancelBtn.onclick = closeModal;
        backdrop.onclick = function (e) {
            if (e.target === backdrop) closeModal();
        };
        linkBtn.onclick = function () {
            const url = (latest && latest.releasePageUrl) || UPDATE_CONFIG.releasePageUrl;
            if (typeof AG.openExternalLink === 'function') AG.openExternalLink(url);
            else if (typeof root.open === 'function') root.open(url, '_blank');
        };

        confirmBtn.onclick = async function () {
            if (updaterState.installing || !latest) return;
            updaterState.installing = true;
            confirmBtn.disabled = true;
            cancelBtn.disabled = true;
            syncUpdateUI();
            progEl.textContent = 'Starting download...';
            progEl.className = 'dialog-message';

            try {
                const res = await installUpdate(latest, function (prog) {
                    if (!prog) return;
                    if (prog.extracting) {
                        updaterState.progressText = 'Extracting & applying update...';
                    } else if (typeof prog.pct === 'number') {
                        updaterState.progressText = 'Downloading ' + prog.pct + '%';
                    } else if (prog.receivedBytes) {
                        updaterState.progressText = 'Downloading ' + (prog.receivedBytes / (1024 * 1024)).toFixed(1) + ' MB';
                    }
                    progEl.textContent = updaterState.progressText;
                    syncUpdateUI();
                });

                updaterState.installing = false;
                updaterState.progressText = '';
                syncUpdateUI();

                if (res && res.mode === 'in_place') {
                    backdrop.classList.add('hidden');
                    dialog.innerHTML = '';
                    const reloadBackdrop = document.getElementById('reload-dialog-backdrop');
                    if (reloadBackdrop) {
                        reloadBackdrop.classList.remove('closing');
                        reloadBackdrop.classList.remove('hidden');
                    }
                    try { sessionStorage.setItem('ag_reloaded', '1'); } catch (eS) {}
                    root.setTimeout(function () {
                        root.location.reload();
                    }, 120);
                } else {
                    confirmBtn.disabled = false;
                    cancelBtn.disabled = false;
                    progEl.textContent = 'Saved to Downloads: ' + (res && res.path ? res.path : 'ZIP ready');
                    progEl.className = 'dialog-message ok';
                    if (typeof AG.setStatus === 'function') AG.setStatus('UPDATE SAVED TO DOWNLOADS \u2713', 'ok');
                }
            } catch (errUpd) {
                updaterState.installing = false;
                updaterState.progressText = '';
                confirmBtn.disabled = false;
                cancelBtn.disabled = false;
                const msg = errUpd && errUpd.message ? errUpd.message : 'Update failed';
                progEl.textContent = 'Error: ' + msg;
                progEl.className = 'dialog-message err';
                syncUpdateUI();
            }
        };

        backdrop.classList.remove('hidden');
    }

    function init() {
        if (updaterState.initialized) return;
        updaterState.initialized = true;
        updaterState.localVersion = getLocalVersion();

        const headerBtn = typeof document !== 'undefined' ? document.getElementById('btn-header-update') : null;
        if (headerBtn) {
            headerBtn.addEventListener('click', function () {
                openUpdateModal();
            });
        }
        const checkBtn = typeof document !== 'undefined' ? document.getElementById('btn-check-updates') : null;
        if (checkBtn) {
            checkBtn.addEventListener('click', function () {
                checkForUpdates({ silent: false });
            });
        }
        const installBtn = typeof document !== 'undefined' ? document.getElementById('btn-install-update') : null;
        if (installBtn) {
            installBtn.addEventListener('click', function () {
                const settingsBackdrop = document.getElementById('settings-dialog-backdrop');
                if (settingsBackdrop) settingsBackdrop.classList.add('hidden');
                openUpdateModal();
            });
        }

        syncUpdateUI();
        if (typeof root.setTimeout === 'function') {
            root.setTimeout(function () {
                checkForUpdates({ silent: true });
            }, 2200);
        }
    }

    AG.updater = {
        UPDATE_CONFIG: UPDATE_CONFIG,
        init: init,
        compareSemver: compareSemver,
        getLocalVersion: getLocalVersion,
        inspectEnvironment: inspectEnvironment,
        pickLatestRelease: pickLatestRelease,
        checkForUpdates: checkForUpdates,
        installUpdate: installUpdate,
        openUpdateModal: openUpdateModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
