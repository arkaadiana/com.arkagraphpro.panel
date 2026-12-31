(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    const UPDATE_CONFIG = {
        fallbackVersion: '4.1.3',
        manifestUrl: 'https://raw.githubusercontent.com/arkaadiana/com.arkagraphpro.panel/pro-features/update-manifest.json',
        releasesApiUrl: 'https://api.github.com/repos/arkaadiana/com.arkagraphpro.panel/releases?per_page=15',
        releasePageUrl: 'https://github.com/arkaadiana/com.arkagraphpro.panel/releases',
        issueNewUrl: 'https://github.com/arkaadiana/com.arkagraphpro.panel/issues/new',
        contactIgUrl: 'https://www.instagram.com/4rrka/'
    };

    const updaterState = {
        initialized: false,
        checking: false,
        installing: false,
        progressText: '',
        localVersion: '4.1.3',
        latest: null,
        history: [],
        historyLoaded: false,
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
            return { hasNode: false, extRoot: extRoot, isDevRepo: false, canWriteExt: false, platform: 'unknown', canElevateWin: false };
        }
        const platform = (node.os && typeof node.os.platform === 'function') ? node.os.platform() : 'unknown';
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
        const canElevateWin = Boolean(!isDevRepo && !canWriteExt && platform === 'win32' && extRoot);
        return {
            hasNode: true,
            extRoot: extRoot,
            isDevRepo: isDevRepo,
            canWriteExt: canWriteExt,
            platform: platform,
            canElevateWin: canElevateWin
        };
    }

    function formatReleaseNotePreview(raw) {
        return String(raw || '')
            .replace(/^#+\s*/gm, '')
            .replace(/[*_`]+/g, '')
            .replace(/\s*-\s+/g, ' · ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function psQuote(str) {
        return "'" + String(str || '').replace(/'/g, "''") + "'";
    }

    function applyUpdateElevatedWin(node, payloadRoot, extRoot, copyItems) {
        return new Promise(function (resolve) {
            const stamp = Date.now();
            const scriptPath = node.path.join(node.os.tmpdir(), 'arkagraph-apply-' + stamp + '.ps1');
            const statusPath = node.path.join(node.os.tmpdir(), 'arkagraph-status-' + stamp + '.txt');
            const lines = [
                "$ErrorActionPreference = 'Stop'",
                "$statusFile = " + psQuote(statusPath),
                "$srcRoot = " + psQuote(payloadRoot),
                "$dstRoot = " + psQuote(extRoot),
                'try {'
            ];
            for (let i = 0; i < copyItems.length; i++) {
                const rel = copyItems[i];
                const isDir = (rel === 'dist' || rel === 'host' || rel === 'CSXS');
                lines.push("  $s = Join-Path $srcRoot " + psQuote(rel));
                lines.push("  $d = Join-Path $dstRoot " + psQuote(rel));
                lines.push('  if (Test-Path -LiteralPath $s) {');
                if (isDir) {
                    lines.push('    if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force }');
                    lines.push('    Copy-Item -LiteralPath $s -Destination $d -Recurse -Force');
                } else {
                    lines.push('    Copy-Item -LiteralPath $s -Destination $d -Force');
                }
                lines.push('  }');
            }
            lines.push("  Set-Content -LiteralPath $statusFile -Value 'OK' -Encoding UTF8");
            lines.push('} catch {');
            lines.push('  Set-Content -LiteralPath $statusFile -Value ($_.Exception.Message) -Encoding UTF8');
            lines.push('  exit 1');
            lines.push('}');

            try {
                node.fs.writeFileSync(scriptPath, lines.join('\r\n'), 'utf8');
            } catch (eWrite) {
                resolve({ ok: false, cancelled: false, error: eWrite && eWrite.message ? eWrite.message : 'Script write error' });
                return;
            }

            const launcherCmd =
                "Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File'," +
                psQuote(scriptPath) +
                ')';

            node.cp.execFile(
                'powershell.exe',
                ['-NoProfile', '-NonInteractive', '-Command', launcherCmd],
                { windowsHide: true },
                function (err) {
                    let statusText = '';
                    try {
                        if (node.fs.existsSync(statusPath)) {
                            statusText = String(node.fs.readFileSync(statusPath, 'utf8') || '').trim();
                        }
                    } catch (eRead) {}
                    try { if (node.fs.existsSync(scriptPath)) node.fs.unlinkSync(scriptPath); } catch (eS1) {}
                    try { if (node.fs.existsSync(statusPath)) node.fs.unlinkSync(statusPath); } catch (eS2) {}

                    if (statusText.indexOf('OK') === 0) {
                        resolve({ ok: true });
                        return;
                    }
                    if (!statusText && err) {
                        resolve({ ok: false, cancelled: true, error: 'Admin permission cancelled' });
                        return;
                    }
                    resolve({ ok: false, cancelled: false, error: statusText || (err && err.message) || 'Elevated install failed' });
                }
            );
        });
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
                    'User-Agent': 'ArkaGraph/4.0 (After Effects CEP)',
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

    function getReleaseHistory(releasesArray) {
        if (!Array.isArray(releasesArray)) return [];
        const list = [];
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
            list.push({
                version: ver,
                tag: tag,
                publishedAt: rel.published_at ? String(rel.published_at).slice(0, 10) : '',
                notes: String(rel.body || ('ArkaGraph Pro ' + tag)).trim(),
                zipUrl: zipAsset ? zipAsset.browser_download_url : '',
                sizeBytes: zipAsset ? (Number(zipAsset.size) || 0) : 0,
                releasePageUrl: rel.html_url || UPDATE_CONFIG.releasePageUrl
            });
        }
        list.sort(function (a, b) {
            return compareSemver(b.version, a.version);
        });
        return list;
    }

    function pickLatestRelease(releasesArray) {
        const list = getReleaseHistory(releasesArray);
        return list.length > 0 ? list[0] : null;
    }

    function formatBytesMb(bytes) {
        const n = Number(bytes);
        if (!Number.isFinite(n) || n <= 0) return '';
        return (n / (1024 * 1024)).toFixed(1) + ' MB';
    }

    function downloadZipWithProgress(node, url, zipPath, redirectsLeft, onProgress) {
        const remaining = typeof redirectsLeft === 'number' ? redirectsLeft : 8;
        return new Promise(function (resolve, reject) {
            const client = url.indexOf('https://') === 0 ? node.https : node.http;
            const req = client.get(url, {
                headers: {
                    'User-Agent': 'ArkaGraph/4.0 (After Effects CEP)',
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
                headerBtn.title = 'Update Available: v' + latestVer + ' (Click to install or manage versions)';
            }
        }
        if (headerLbl && latestVer) {
            headerLbl.textContent = 'v' + latestVer;
        }

        const statusEl = typeof document !== 'undefined' ? document.getElementById('settings-update-status') : null;
        const checkBtn = typeof document !== 'undefined' ? document.getElementById('btn-check-updates') : null;
        const versionsBtn = typeof document !== 'undefined' ? document.getElementById('btn-open-versions') : null;
        const installBtn = typeof document !== 'undefined' ? document.getElementById('btn-install-update') : null;
        if (statusEl) {
            if (updaterState.checking) {
                statusEl.textContent = 'Checking for updates...';
                statusEl.className = 'settings-toggle-text';
            } else if (updaterState.installing) {
                statusEl.textContent = updaterState.progressText || 'Downloading package...';
                statusEl.className = 'settings-toggle-text';
            } else if (updaterState.hasUpdate && updaterState.latest) {
                statusEl.textContent = 'Update v' + updaterState.latest.version + ' ready (current v' + localVer + ')';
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
            checkBtn.textContent = updaterState.checking ? 'Checking...' : 'Check';
        }
        if (versionsBtn) {
            versionsBtn.disabled = updaterState.installing;
        }
        if (installBtn) {
            installBtn.classList.toggle('hidden', !updaterState.hasUpdate);
            installBtn.disabled = updaterState.installing;
            installBtn.textContent = updaterState.installing ? 'Updating...' : 'Update';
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
            let history = [];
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

            if (!silent || !candidate || (opts && opts.includeHistory)) {
                try {
                    const releases = await httpGetJson(node, UPDATE_CONFIG.releasesApiUrl, 4);
                    history = getReleaseHistory(releases);
                    updaterState.historyLoaded = true;
                    if (history.length > 0 && (!candidate || compareSemver(history[0].version, candidate.version) > 0)) {
                        candidate = history[0];
                    }
                } catch (eApi) {
                    if (!candidate) throw eApi;
                }
            }

            if (candidate && history.every(function (h) { return compareSemver(h.version, candidate.version) !== 0; })) {
                history.unshift(candidate);
                history.sort(function (a, b) { return compareSemver(b.version, a.version); });
            }

            updaterState.latest = candidate;
            updaterState.history = history;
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
        const canDirectReplace = !!(env.hasNode && !env.isDevRepo && env.canWriteExt && env.extRoot);
        const canElevatedReplace = !!(env.hasNode && !env.isDevRepo && !env.canWriteExt && env.canElevateWin && env.extRoot);
        const targetZipName = 'ArkaGraph_Pro_v' + normalizeVersion(info.version) + '.zip';

        if (!canDirectReplace && !canElevatedReplace) {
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
            if (canDirectReplace) {
                for (let i = 0; i < copyItems.length; i++) {
                    const rel = copyItems[i];
                    const srcItem = node.path.join(payloadRoot, rel);
                    const dstItem = node.path.join(env.extRoot, rel);
                    if (!node.fs.existsSync(srcItem)) continue;
                    const isDir = (rel === 'dist' || rel === 'host' || rel === 'CSXS');
                    if (isDir && node.fs.existsSync(dstItem)) {
                        node.fs.rmSync(dstItem, { recursive: true, force: true });
                    }
                    node.fs.cpSync(srcItem, dstItem, { recursive: true, force: true });
                }
                return { mode: 'in_place', path: env.extRoot };
            }

            if (typeof onProgress === 'function') {
                onProgress({ elevating: true, pct: 100 });
            }
            const elevRes = await applyUpdateElevatedWin(node, payloadRoot, env.extRoot, copyItems);
            if (elevRes && elevRes.ok) {
                return { mode: 'in_place', path: env.extRoot, elevated: true };
            }
            const dlDir = node.path.join(node.os.homedir(), 'Downloads');
            if (!node.fs.existsSync(dlDir)) node.fs.mkdirSync(dlDir, { recursive: true });
            const outZip = node.path.join(dlDir, targetZipName);
            node.fs.copyFileSync(tmpZip, outZip);
            revealFile(node, outZip);
            return {
                mode: 'downloaded',
                path: outZip,
                reason: elevRes && elevRes.cancelled ? 'uac_cancelled' : 'uac_failed',
                error: elevRes && elevRes.error ? elevRes.error : ''
            };
        } finally {
            try { if (node.fs.existsSync(tmpZip)) node.fs.unlinkSync(tmpZip); } catch (eZ) {}
            try { if (node.fs.existsSync(stageDir)) node.fs.rmSync(stageDir, { recursive: true, force: true }); } catch (eS) {}
        }
    }

    function buildBugReportText(userNote) {
        const node = getNodeModules();
        const env = inspectEnvironment(node);
        const localVer = updaterState.localVersion || getLocalVersion(node);
        const hostLabel = AG.csInterface ? 'After Effects CEP' : 'Browser Preview';
        const platform = (node && node.os && typeof node.os.platform === 'function') ? node.os.platform() : 'unknown';
        const modeLabel = env.isDevRepo ? 'Dev Repo (.git)' : (env.canWriteExt ? 'User CEP Folder' : 'System/Read-Only');
        const lines = [
            'ArkaGraph Pro Bug Report',
            'Version: v' + localVer,
            'Host: ' + hostLabel + ' (' + platform + ')',
            'Install Mode: ' + modeLabel
        ];
        if (updaterState.error) {
            lines.push('Last Update Error: ' + updaterState.error);
        }
        if (userNote && String(userNote).trim()) {
            lines.push('');
            lines.push('Details:');
            lines.push(String(userNote).trim());
        }
        return lines.join('\n');
    }

    function copyTextToClipboard(text) {
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(text);
                return true;
            }
        } catch (e) {}
        try {
            if (typeof document !== 'undefined') {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                return true;
            }
        } catch (eFallback) {}
        return false;
    }

    function openExternal(url) {
        if (typeof AG.openExternalLink === 'function') {
            AG.openExternalLink(url);
        } else if (typeof root.open === 'function') {
            root.open(url, '_blank');
        }
    }

    function openBugReportModal(prefillNote) {
        const backdrop = document.getElementById('vault-dialog-backdrop');
        const dialog = document.getElementById('vault-dialog');
        if (!backdrop || !dialog) return;

        const closeIcon = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        const localVer = updaterState.localVersion || getLocalVersion();

        dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">Report Bug (@4rrka)</div>' +
                    '<div class="dialog-description">Send diagnostics from v' + localVer + ' via Instagram DM or GitHub Issues.</div>' +
                '</div>' +
                '<button id="ag-bug-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + closeIcon + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<label class="vault-field-label" for="ag-bug-desc">What went wrong?</label>' +
                '<textarea id="ag-bug-desc" class="ag-bug-textarea" rows="4" placeholder="Describe the bug or which version caused it..."></textarea>' +
                '<div id="ag-bug-msg" class="dialog-message"></div>' +
            '</div>' +
            '<div class="dialog-actions ag-bug-actions">' +
                '<button id="ag-bug-copy" class="dialog-btn ghost" type="button">Copy Report</button>' +
                '<button id="ag-bug-ig" class="dialog-btn ghost" type="button">DM @4rrka \u2197</button>' +
                '<button id="ag-bug-gh" class="dialog-btn accent" type="button">GitHub Issue \u2197</button>' +
            '</div>';

        const descEl = document.getElementById('ag-bug-desc');
        const msgEl = document.getElementById('ag-bug-msg');
        if (descEl && prefillNote) descEl.value = prefillNote;

        function closeBugModal() {
            backdrop.classList.add('hidden');
            dialog.innerHTML = '';
        }

        document.getElementById('ag-bug-close').onclick = closeBugModal;
        backdrop.onclick = function (e) {
            if (e.target === backdrop) closeBugModal();
        };
        document.getElementById('ag-bug-copy').onclick = function () {
            const report = buildBugReportText(descEl ? descEl.value : '');
            copyTextToClipboard(report);
            msgEl.textContent = 'Bug report copied to clipboard.';
            msgEl.className = 'dialog-message ok';
            if (typeof AG.setStatus === 'function') AG.setStatus('BUG REPORT COPIED \u2713', 'ok');
        };
        document.getElementById('ag-bug-ig').onclick = function () {
            const report = buildBugReportText(descEl ? descEl.value : '');
            copyTextToClipboard(report);
            msgEl.textContent = 'Report copied — paste into DM @4rrka.';
            msgEl.className = 'dialog-message ok';
            openExternal(UPDATE_CONFIG.contactIgUrl);
        };
        document.getElementById('ag-bug-gh').onclick = function () {
            const body = buildBugReportText(descEl ? descEl.value : '');
            const title = 'Bug Report (v' + localVer + ')';
            const url = UPDATE_CONFIG.issueNewUrl + '?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
            openExternal(url);
        };

        backdrop.classList.remove('hidden');
        if (descEl) descEl.focus();
    }

    function getLangCode() {
        return (AG.currentSettings && AG.currentSettings.features && AG.currentSettings.features.language === 'id') ? 'id' : 'en';
    }

    function ensureInstallOverlay() {
        let backdrop = document.getElementById('ag-upd-install-backdrop');
        if (backdrop) return backdrop;
        const isId = getLangCode() === 'id';
        backdrop = document.createElement('div');
        backdrop.id = 'ag-upd-install-backdrop';
        backdrop.className = 'dialog-backdrop ag-upd-install-backdrop hidden';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');
        backdrop.setAttribute('aria-live', 'polite');
        backdrop.innerHTML =
            '<div class="ag-upd-install-card">' +
                '<div class="ag-upd-install-media">' +
                    '<video id="ag-inst-video" class="ag-upd-install-video" src="assets/media/ArkaGraph-Loader.webm" autoplay loop muted playsinline></video>' +
                    '<div id="ag-inst-spinner" class="ag-upd-install-spinner hidden" aria-hidden="true"></div>' +
                '</div>' +
                '<div id="ag-inst-title" class="ag-upd-install-title"></div>' +
                '<div class="ag-upd-install-steps">' +
                    '<div id="ag-inst-step-dl" class="ag-upd-step is-active">' +
                        '<span class="ag-upd-step-dot">1</span>' +
                        '<span>' + (isId ? 'Download' : 'Download') + '</span>' +
                    '</div>' +
                    '<span class="ag-upd-step-line" aria-hidden="true"></span>' +
                    '<div id="ag-inst-step-inst" class="ag-upd-step">' +
                        '<span class="ag-upd-step-dot">2</span>' +
                        '<span>' + (isId ? 'Install' : 'Install') + '</span>' +
                    '</div>' +
                '</div>' +
                '<div class="ag-upd-install-bar-row">' +
                    '<div class="ag-upd-install-bar">' +
                        '<div id="ag-inst-bar-fill" class="ag-upd-install-bar-fill"></div>' +
                    '</div>' +
                    '<span id="ag-inst-pct" class="ag-upd-install-pct">0%</span>' +
                '</div>' +
                '<div id="ag-inst-status" class="ag-upd-install-status"></div>' +
                '<div id="ag-inst-hint" class="ag-upd-install-hint">' + (isId ? 'Jangan tutup After Effects — panel akan reload otomatis setelah selesai.' : 'Keep After Effects open — the panel reloads automatically when finished.') + '</div>' +
            '</div>';
        document.body.appendChild(backdrop);
        const videoEl = document.getElementById('ag-inst-video');
        const spinnerEl = document.getElementById('ag-inst-spinner');
        if (videoEl) {
            videoEl.addEventListener('error', function () {
                videoEl.classList.add('hidden');
                if (spinnerEl) spinnerEl.classList.remove('hidden');
            });
        }
        return backdrop;
    }

    function updateInstallOverlay(opts) {
        const backdrop = ensureInstallOverlay();
        if (!backdrop) return;
        const isId = getLangCode() === 'id';
        const titleEl = document.getElementById('ag-inst-title');
        const statusEl = document.getElementById('ag-inst-status');
        const pctEl = document.getElementById('ag-inst-pct');
        const fillEl = document.getElementById('ag-inst-bar-fill');
        const stepDl = document.getElementById('ag-inst-step-dl');
        const stepInst = document.getElementById('ag-inst-step-inst');
        const videoEl = document.getElementById('ag-inst-video');
        const hintEl = document.getElementById('ag-inst-hint');

        if (opts && opts.title && titleEl) titleEl.textContent = opts.title;
        if (opts && typeof opts.status === 'string' && statusEl) statusEl.textContent = opts.status;
        if (hintEl) {
            hintEl.textContent = isId
                ? 'Jangan tutup After Effects — panel akan reload otomatis setelah selesai.'
                : 'Keep After Effects open — the panel reloads automatically when finished.';
        }

        const stage = (opts && opts.stage) || 'download';
        const pct = opts && typeof opts.pct === 'number' ? Math.max(0, Math.min(100, Math.round(opts.pct))) : null;

        if (stepDl && stepInst) {
            const dlDot = stepDl.querySelector('.ag-upd-step-dot');
            const instDot = stepInst.querySelector('.ag-upd-step-dot');
            if (stage === 'install') {
                stepDl.classList.remove('is-active');
                stepDl.classList.add('is-done');
                if (dlDot) dlDot.textContent = '\u2713';
                stepInst.classList.remove('is-done');
                stepInst.classList.add('is-active');
                if (instDot) instDot.textContent = '2';
            } else {
                stepDl.classList.remove('is-done');
                stepDl.classList.add('is-active');
                if (dlDot) dlDot.textContent = '1';
                stepInst.classList.remove('is-active', 'is-done');
                if (instDot) instDot.textContent = '2';
            }
        }

        if (fillEl) {
            if (stage === 'install') {
                fillEl.classList.add('is-indeterminate');
                fillEl.style.width = '100%';
            } else {
                fillEl.classList.remove('is-indeterminate');
                fillEl.style.width = (pct !== null ? Math.max(3, pct) : 8) + '%';
            }
        }
        if (pctEl) {
            pctEl.textContent = stage === 'install' ? '...' : (pct !== null ? (pct + '%') : '...');
        }

        if (backdrop.classList.contains('hidden')) {
            backdrop.classList.remove('hidden');
            if (videoEl && typeof videoEl.play === 'function') {
                try { videoEl.currentTime = 0; videoEl.play(); } catch (ePlay) {}
            }
        }
    }

    function hideInstallOverlay() {
        const backdrop = document.getElementById('ag-upd-install-backdrop');
        if (backdrop) backdrop.classList.add('hidden');
    }

    function openUpdateModal() {
        const backdrop = document.getElementById('vault-dialog-backdrop');
        const dialog = document.getElementById('vault-dialog');
        if (!backdrop || !dialog) return;

        const closeIcon = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        const env = inspectEnvironment();
        const localVer = updaterState.localVersion || getLocalVersion();
        const canInPlace = !!(env.hasNode && !env.isDevRepo && (env.canWriteExt || env.canElevateWin));
        const modeDesc = env.canWriteExt
            ? 'Update or rollback re-downloads only the chosen ZIP (no backup bloat). Your Vault & SFX assets stay intact.'
            : (env.canElevateWin
                ? 'System CEP folder detected. Windows will ask for Admin permission (UAC) to install in-place automatically.'
                : (env.isDevRepo
                    ? 'Development workspace (.git) detected. Selected version ZIP will save to Downloads.'
                    : 'System CEP folder requires Admin rights. Selected version ZIP will save to Downloads.'));

        dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">Updates &amp; Version Rollback</div>' +
                    '<div class="dialog-description">Installed: v' + localVer + '</div>' +
                '</div>' +
                '<button id="ag-upd-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + closeIcon + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<div class="ag-upd-mode-note" id="ag-upd-mode-note"></div>' +
                '<div id="ag-upd-versions-list" class="ag-upd-versions-list"></div>' +
                '<div class="dialog-message" id="ag-upd-progress"></div>' +
            '</div>' +
            '<div class="dialog-actions ag-upd-footer-actions">' +
                '<button id="ag-upd-report-bug" class="dialog-btn ghost" type="button">Report Bug</button>' +
                '<button id="ag-upd-refresh" class="dialog-btn ghost" type="button">Refresh</button>' +
                '<button id="ag-upd-cancel" class="dialog-btn ghost" type="button">Close</button>' +
            '</div>';

        document.getElementById('ag-upd-mode-note').textContent = modeDesc;

        const listEl = document.getElementById('ag-upd-versions-list');
        const progEl = document.getElementById('ag-upd-progress');
        const refreshBtn = document.getElementById('ag-upd-refresh');
        const cancelBtn = document.getElementById('ag-upd-cancel');
        const bugBtn = document.getElementById('ag-upd-report-bug');

        function closeModal() {
            if (updaterState.installing) return;
            backdrop.classList.add('hidden');
            dialog.innerHTML = '';
        }

        async function runInstallRelease(rel) {
            if (updaterState.installing || !rel) return;
            const isRollback = compareSemver(rel.version, localVer) < 0;
            const isId = getLangCode() === 'id';
            const overlayTitle = isRollback
                ? (isId ? ('Rollback ke v' + rel.version) : ('Rolling back to v' + rel.version))
                : (isId ? ('Memasang v' + rel.version) : ('Installing v' + rel.version));
            updaterState.installing = true;
            refreshBtn.disabled = true;
            cancelBtn.disabled = true;
            bugBtn.disabled = true;
            renderVersionsList();
            syncUpdateUI();
            progEl.textContent = 'Downloading v' + rel.version + '...';
            progEl.className = 'dialog-message';
            updateInstallOverlay({
                title: overlayTitle,
                stage: 'download',
                pct: 0,
                status: isId ? ('Mengunduh paket v' + rel.version + '...') : ('Downloading v' + rel.version + ' package...')
            });

            try {
                const res = await installUpdate(rel, function (prog) {
                    if (!prog) return;
                    if (prog.elevating) {
                        updaterState.progressText = isId ? 'Menunggu izin Admin Windows (UAC)...' : 'Waiting for Windows Admin (UAC)...';
                        updateInstallOverlay({ stage: 'install', status: updaterState.progressText });
                    } else if (prog.extracting) {
                        updaterState.progressText = isId ? ('Mengekstrak & memasang v' + rel.version + '...') : ('Extracting & installing v' + rel.version + '...');
                        updateInstallOverlay({ stage: 'install', status: updaterState.progressText });
                    } else if (typeof prog.pct === 'number') {
                        updaterState.progressText = (isId ? 'Mengunduh v' : 'Downloading v') + rel.version + ': ' + prog.pct + '%';
                        updateInstallOverlay({ stage: 'download', pct: prog.pct, status: updaterState.progressText });
                    } else if (prog.receivedBytes) {
                        updaterState.progressText = (isId ? 'Mengunduh v' : 'Downloading v') + rel.version + ': ' + (prog.receivedBytes / (1024 * 1024)).toFixed(1) + ' MB';
                        updateInstallOverlay({ stage: 'download', pct: null, status: updaterState.progressText });
                    }
                    progEl.textContent = updaterState.progressText;
                    syncUpdateUI();
                });

                updaterState.installing = false;
                updaterState.progressText = '';
                hideInstallOverlay();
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
                    refreshBtn.disabled = false;
                    cancelBtn.disabled = false;
                    bugBtn.disabled = false;
                    renderVersionsList();
                    progEl.textContent = 'Saved to Downloads: ' + (res && res.path ? res.path : 'ZIP ready');
                    progEl.className = 'dialog-message ok';
                    if (typeof AG.setStatus === 'function') AG.setStatus('PACKAGE SAVED TO DOWNLOADS \u2713', 'ok');
                }
            } catch (errUpd) {
                updaterState.installing = false;
                updaterState.progressText = '';
                hideInstallOverlay();
                refreshBtn.disabled = false;
                cancelBtn.disabled = false;
                bugBtn.disabled = false;
                const msg = errUpd && errUpd.message ? errUpd.message : 'Download failed';
                progEl.textContent = 'Error: ' + msg;
                progEl.className = 'dialog-message err';
                renderVersionsList();
                syncUpdateUI();
            }
        }

        function triggerVersionAction(rel, cmp) {
            if (!rel || !rel.zipUrl) {
                openExternal((rel && rel.releasePageUrl) || UPDATE_CONFIG.releasePageUrl);
                return;
            }
            if (cmp < 0 && typeof AG.confirmModal === 'function') {
                AG.confirmModal({
                    title: 'Rollback to v' + rel.version + '?',
                    description: 'Re-download v' + rel.version + ' from GitHub and switch back to it? Your Vault, SFX packs, and presets stay untouched.',
                    confirmLabel: 'Rollback',
                    tone: 'danger',
                    onConfirm: function () { runInstallRelease(rel); }
                });
                return;
            }
            runInstallRelease(rel);
        }

        function renderVersionsList() {
            if (!listEl) return;
            listEl.innerHTML = '';
            if (updaterState.checking) {
                listEl.innerHTML = '<div class="ag-cat-picker-empty">Fetching versions from GitHub...</div>';
                return;
            }
            const list = Array.isArray(updaterState.history) && updaterState.history.length > 0
                ? updaterState.history
                : (updaterState.latest ? [updaterState.latest] : []);
            if (list.length === 0) {
                listEl.innerHTML = '<div class="ag-cat-picker-empty">No releases loaded. Click Refresh to check GitHub.</div>';
                return;
            }
            list.forEach(function (rel) {
                const cmp = compareSemver(rel.version, localVer);
                const row = document.createElement('div');
                row.className = 'ag-upd-ver-row' + (cmp === 0 ? ' is-current' : '');

                const left = document.createElement('div');
                left.className = 'ag-upd-ver-info';
                const topLine = document.createElement('div');
                topLine.className = 'ag-upd-ver-top';
                const verSpan = document.createElement('span');
                verSpan.className = 'ag-upd-ver-tag';
                verSpan.textContent = 'v' + rel.version;
                topLine.appendChild(verSpan);

                const sz = formatBytesMb(rel.sizeBytes);
                if (sz || rel.publishedAt) {
                    const metaSpan = document.createElement('span');
                    metaSpan.className = 'ag-upd-ver-meta';
                    metaSpan.textContent = [sz, rel.publishedAt].filter(Boolean).join(' \u00B7 ');
                    topLine.appendChild(metaSpan);
                }
                const noteLine = document.createElement('div');
                noteLine.className = 'ag-upd-ver-note';
                noteLine.textContent = formatReleaseNotePreview(rel.notes);
                left.appendChild(topLine);
                left.appendChild(noteLine);

                const actBtn = document.createElement('button');
                actBtn.type = 'button';
                if (cmp === 0) {
                    actBtn.className = 'btn-secondary ag-upd-ver-btn';
                    actBtn.textContent = 'Current';
                    actBtn.disabled = true;
                } else if (cmp > 0) {
                    actBtn.className = 'btn-primary ag-upd-ver-btn';
                    actBtn.textContent = rel.zipUrl ? (canInPlace ? 'Update' : 'Get ZIP') : 'Open \u2197';
                    actBtn.disabled = updaterState.installing;
                    actBtn.addEventListener('click', function () { triggerVersionAction(rel, cmp); });
                } else {
                    actBtn.className = 'btn-danger ag-upd-ver-btn';
                    actBtn.textContent = rel.zipUrl ? 'Rollback' : 'Open \u2197';
                    actBtn.disabled = updaterState.installing;
                    actBtn.addEventListener('click', function () { triggerVersionAction(rel, cmp); });
                }

                left.title = 'Click to view concise changelog for v' + rel.version;
                left.style.cursor = 'pointer';
                left.addEventListener('click', function () {
                    if (updaterState.installing) return;
                    openWhatsNewModal({ version: rel.version, notes: rel.notes, previewOnly: true, returnToVersions: true });
                });
                row.appendChild(left);
                row.appendChild(actBtn);
                listEl.appendChild(row);
            });
        }

        document.getElementById('ag-upd-close').onclick = closeModal;
        cancelBtn.onclick = closeModal;
        backdrop.onclick = function (e) {
            if (e.target === backdrop) closeModal();
        };
        bugBtn.onclick = function () {
            if (updaterState.installing) return;
            openBugReportModal();
        };
        refreshBtn.onclick = async function () {
            if (updaterState.checking || updaterState.installing) return;
            refreshBtn.disabled = true;
            renderVersionsList();
            await checkForUpdates({ silent: false, includeHistory: true });
            refreshBtn.disabled = false;
            renderVersionsList();
        };

        renderVersionsList();
        backdrop.classList.remove('hidden');

        if (!updaterState.historyLoaded) {
            checkForUpdates({ silent: true, includeHistory: true }).then(function () {
                if (!backdrop.classList.contains('hidden')) {
                    renderVersionsList();
                }
            });
        }
    }

    const WHATS_NEW_HIGHLIGHTS = {
        en: {
            '4.1.3': [
                { badge: 'IMPROVED', title: 'Modern Header ≡ Menu & Canvas ⋯', desc: 'Keeps Search 1-click outside a labeled vertical ≡ menu on narrow headers, while canvas actions use a horizontal ⋯ icon — no more twin ⋮ buttons.', tourStep: null },
                { badge: 'NEW', title: 'Focused Update & Install Modal', desc: 'Dedicated centered progress overlay with ArkaGraph-Loader.webm, 2-step Download -> Install tracker, and live progress bar.', tourStep: 'updater' },
                { badge: 'IMPROVED', title: 'Updated v4 README', desc: 'Refreshed repository README with full Pro v4 features, AE compatibility table, install steps, and shortcuts.', tourStep: null }
            ],
            '4.1.2': [
                { badge: 'IMPROVED', title: 'Responsive Header ⋮ Menu', desc: 'Header actions tuck into a crisp ⋮ popover floating cleanly above tabs at <= 335px while keeping ARKAGRAPH PRO visible.', tourStep: null },
                { badge: 'IMPROVED', title: 'Ultra-Narrow Logo Mode', desc: 'Below 245px, only the ArkaGraph mark and ⋮ button remain for zero overlap at any panel width.', tourStep: null }
            ],
            '4.1.1': [
                { badge: 'IMPROVED', title: 'Icon Mode for Curve Tabs & Drawer Strip', desc: 'Curve tabs switch cleanly to 6 SVG icons at <= 400px (zero clipping), and Tune/Modifiers/Anchor switch to icons on ultra-narrow panels.', tourStep: null },
                { badge: 'FIX', title: 'Tighter Canvas Header & Full-Width ⋮ Popover', desc: 'Sync/Undo/Redo/Flip stay on 1 crisp row down to 325px and collapse into a fixed full-width ⋮ popover below 325px with unclipped coords.', tourStep: null }
            ],
            '4.1.0': [
                { badge: 'NEW', title: 'Responsive Sub-Navbars & Canvas Menu', desc: 'Sub-tabs auto-switch to icons on narrow panels and graph tools tuck into a clean ⋮ menu so the canvas stays spacious.', tourStep: null },
                { badge: 'NEW', title: 'WebM Install Loader Animation', desc: 'Smooth bundled ArkaGraph-Loader.webm animation while downloading and applying updates.', tourStep: 'updater' },
                { badge: 'FIX', title: 'Separate Dev & Prod Version Tracking', desc: 'ArkaGraph Dev now tracks lastSeenVersionDev so it never steals What\'s New triggers from production.', tourStep: 'updater' }
            ],
            '4.0.6': [
                { badge: 'NEW', title: 'Auto SFX Pack Notifications', desc: 'Checks sfx-packs.json in the background and shows a subtle dot on Vault & SFX whenever a new Vol arrives.', tourStep: 'sfxPacks' },
                { badge: 'IMPROVED', title: 'One-Click Acknowledge', desc: 'Opening the ArkaSFX Volume selector automatically clears the notification badge.', tourStep: 'sfxPacks' }
            ],
            '4.0.5': [
                { badge: 'FIX', title: 'Startup Tutorial Toggle Fixed', desc: 'Enabling Startup Tutorial in Settings now reliably triggers the tour on next launch.', tourStep: 'headerTools' },
                { badge: 'NEW', title: 'Per-Version Changelog & Progress Bar', desc: 'Click any version row in Versions to read its concise summary, plus a visual update bar.', tourStep: 'updater' },
                { badge: 'IMPROVED', title: "Clearer \"What's New\" Button", desc: 'Renamed the Settings button to "What\'s New" so it is easy to find anytime.', tourStep: 'updater' }
            ],
            '4.0.4': [
                { badge: 'NEW', title: "What's New Modal on Upgrade", desc: 'Automatically highlights new features after every update or migration.', tourStep: 'updater' },
                { badge: 'NEW', title: 'Smart First-Run Guide', desc: 'Opens the interactive tour for new installs and What\'s New for upgrading users.', tourStep: 'headerTools' },
                { badge: 'IMPROVED', title: 'Non-Destructive Typewriter Cursor', desc: 'Customize color, Bold, Italic & font per character with auto-linked cursor layer.', tourStep: null },
                { badge: 'FIX', title: 'Mask-Aware Anchor & Align', desc: 'Centers and aligns directly to active mask bounds just like Animation Composer.', tourStep: null }
            ],
            '4.0.3': [
                { badge: 'NEW', title: 'Non-Destructive Typewriter Cursor', desc: 'Full per-character color, bold, italic & font styling without Source Text lock.', tourStep: null },
                { badge: 'FIX', title: 'Mask-Aware Anchor & Align', desc: 'Anchor Point Mover and Align now respect active ADD/INTERSECT masks.', tourStep: null }
            ],
            '4.0.2': [
                { badge: 'NEW', title: '1-Click Windows UAC Updates', desc: 'Update & rollback directly inside Program Files installs with zero manual zipping.', tourStep: 'updater' },
                { badge: 'FIX', title: 'Layer Inspector Fixes', desc: 'Keeps layers selected on remove and clears ghost text preset cards cleanly.', tourStep: 'inspector' }
            ],
            '4.0.1': [
                { badge: 'IMPROVED', title: 'Icon-Only Settings Tabs', desc: 'Compact equal-width icon tabs with EN/ID hover tooltips — zero overlap on narrow panels.', tourStep: null },
                { badge: 'FIX', title: 'Rollback History Auto-Load', desc: 'Opening Versions now automatically fetches full GitHub release history.', tourStep: 'updater' }
            ],
            '4.0.0': [
                { badge: 'NEW', title: '3D Device Mockups (Advanced 3D)', desc: 'Pro Phone, Ultrabook 14 (hinge angle), Studio Display & Retro CRT TV rigs.', tourStep: 'mockups' },
                { badge: 'NEW', title: 'Adaptive Glass Glare & Auto-Fit', desc: 'Dynamic 360-safe reflection and Selected -> Screen (Fill/Fit/Scale) auto-fit.', tourStep: 'mockups' }
            ],
            '3.0.0': [
                { badge: 'NEW', title: 'Studio, Vault, Icons & SFX Hub', desc: 'Initial Pro v3.0 release with Precomps Vault, Lucide/Iconify Vector Icons, and SFX browser.', tourStep: 'vault' }
            ]
        },
        id: {
            '4.1.3': [
                { badge: 'IMPROVED', title: 'Menu Header ≡ & Kanvas ⋯ Modern', desc: 'Search tetap 1 klik di luar menu vertikal ≡ berlabel saat sempit, sementara aksi kanvas pakai ⋯ horizontal — tidak ada lagi dua ikon ⋮ kembar.', tourStep: null },
                { badge: 'NEW', title: 'Modal Fokus Download & Install Update', desc: 'Overlay progres terpusat dengan animasi ArkaGraph-Loader.webm, indikator 2 tahap Download -> Install, dan progress bar % real-time.', tourStep: 'updater' },
                { badge: 'IMPROVED', title: 'README v4 Diperbarui', desc: 'README repositori kini lengkap mencakup seluruh fitur Pro v4, tabel kompatibilitas AE, panduan install, dan shortcut.', tourStep: null }
            ],
            '4.1.2': [
                { badge: 'IMPROVED', title: 'Menu ⋮ Header Responsif', desc: 'Tombol header otomatis masuk ke popover ⋮ di atas bar tab pada <= 335px sementara ARKAGRAPH PRO tetap terlihat penuh.', tourStep: null },
                { badge: 'IMPROVED', title: 'Mode Logo Ultra-Ramping', desc: 'Di bawah 245px, tersisa ikon logo ArkaGraph dan tombol ⋮ saja tanpa bertumpuk di lebar mana pun.', tourStep: null }
            ],
            '4.1.1': [
                { badge: 'IMPROVED', title: 'Mode Ikon Tab Kurva & Drawer Strip', desc: '6 tab kurva otomatis jadi ikon SVG saat <= 400px tanpa kepotong, serta Tune/Modifiers/Anchor ikut jadi ikon di lebar ekstrem.', tourStep: null },
                { badge: 'FIX', title: 'Header Kanvas Rapat & Popover ⋮ Rapi', desc: 'Tombol Sync/Undo/Redo/Flip tetap 1 baris sampai 325px dan rapi di dalam popover ⋮ lebar penuh di bawah 325px tanpa memotong koordinat.', tourStep: null }
            ],
            '4.1.0': [
                { badge: 'NEW', title: 'Sub-Navbar Responsif & Menu Kanvas ⋮', desc: 'Sub-tab otomatis jadi ikon saat panel sempit & tombol Sync/Undo/Redo/Flip pindah ke menu ⋮ agar kanvas tetap lega.', tourStep: null },
                { badge: 'NEW', title: 'Animasi WebM Saat Install Update', desc: 'Menampilkan animasi ArkaGraph-Loader.webm yang ringan saat download dan install versi baru.', tourStep: 'updater' },
                { badge: 'FIX', title: 'Pisahkan Tracking Dev & Production', desc: 'ArkaGraph Dev memakai lastSeenVersionDev agar tidak memakan trigger What\'s New panel production.', tourStep: 'updater' }
            ],
            '4.0.6': [
                { badge: 'NEW', title: 'Notifikasi Otomatis Vol SFX Baru', desc: 'Cek sfx-packs.json di background & tampilkan titik notif halus di tab Vault & SFX saat ada Vol baru.', tourStep: 'sfxPacks' },
                { badge: 'IMPROVED', title: 'Otomatis Bersih Saat Dibuka', desc: 'Membuka daftar install ArkaSFX langsung membersihkan badge notifikasi.', tourStep: 'sfxPacks' }
            ],
            '4.0.5': [
                { badge: 'FIX', title: 'Toggle Startup Tutorial Diperbaiki', desc: 'Mengaktifkan Startup Tutorial di Pengaturan kini benar-benar memicu tur saat buka ulang.', tourStep: 'headerTools' },
                { badge: 'NEW', title: 'Ringkasan Changelog & Progress Bar', desc: 'Klik baris versi mana pun di Versions untuk baca ringkasannya + bar progres update.', tourStep: 'updater' },
                { badge: 'IMPROVED', title: "Tombol \"What's New\" Lebih Jelas", desc: 'Label tombol di Pengaturan diubah menjadi "What\'s New" agar mudah dibuka ulang kapan saja.', tourStep: 'updater' }
            ],
            '4.0.4': [
                { badge: 'NEW', title: 'Modal What\'s New Saat Upgrade', desc: 'Otomatis menampilkan ringkasan fitur baru setiap selesai update atau migrasi versi.', tourStep: 'updater' },
                { badge: 'NEW', title: 'Trigger Panduan Pintar', desc: 'Install baru langsung membuka tur interaktif; user lama melihat What\'s New sekali per versi.', tourStep: 'headerTools' },
                { badge: 'IMPROVED', title: 'Typewriter Cursor Non-Destructive', desc: 'Bebas ubah warna, Bold, Italic & font per huruf dengan layer kursor otomatis.', tourStep: null },
                { badge: 'FIX', title: 'Anchor & Align Mengikuti Mask', desc: 'Titik tengah & perataan otomatis membaca batas mask aktif seperti Animation Composer.', tourStep: null }
            ],
            '4.0.3': [
                { badge: 'NEW', title: 'Typewriter Cursor Non-Destructive', desc: 'Warna, bold, italic & font per karakter bekerja penuh tanpa mengunci Source Text.', tourStep: null },
                { badge: 'FIX', title: 'Anchor & Align Mengikuti Mask', desc: 'Anchor Point Mover dan Align kini menghitung batas mask aktif.', tourStep: null }
            ],
            '4.0.2': [
                { badge: 'NEW', title: 'Update 1-Klik via Windows UAC', desc: 'Update & rollback langsung dari panel meski terpasang di Program Files.', tourStep: 'updater' },
                { badge: 'FIX', title: 'Perbaikan Layer Inspector', desc: 'Layer tetap terseleksi saat Remove dan ghost card text preset terhapus bersih.', tourStep: 'inspector' }
            ],
            '4.0.1': [
                { badge: 'IMPROVED', title: 'Tab Pengaturan Icon-Only', desc: 'Ikon lebar sama rata dengan tooltip hover EN/ID tanpa overlap di panel sempit.', tourStep: null },
                { badge: 'FIX', title: 'Auto-Load Riwayat Rollback', desc: 'Membuka Versions langsung memuat seluruh riwayat rilis GitHub secara otomatis.', tourStep: 'updater' }
            ],
            '4.0.0': [
                { badge: 'NEW', title: 'Mockup 3D (Advanced 3D GLB)', desc: 'Pro Phone, Ultrabook 14 (engsel), Studio Display & Retro CRT TV siap pakai.', tourStep: 'mockups' },
                { badge: 'NEW', title: 'Adaptive Glare & Auto-Fit Layer', desc: 'Pantulan kaca adaptif 360 derajat dan Selected -> Screen (Fill/Fit/Scale).', tourStep: 'mockups' }
            ],
            '3.0.0': [
                { badge: 'NEW', title: 'Hub Studio, Vault, Icons & SFX', desc: 'Rilis awal Pro v3.0 dengan Precomps Vault, ikon vektor Lucide/Iconify & browser SFX.', tourStep: 'vault' }
            ]
        }
    };

    function getUiLang() {
        if (AG.currentSettings && AG.currentSettings.features && AG.currentSettings.features.language === 'id') {
            return 'id';
        }
        return 'en';
    }

    function getStartupAction(localVer, features, isDev) {
        const feat = features && typeof features === 'object' ? features : {};
        const cur = normalizeVersion(localVer || UPDATE_CONFIG.fallbackVersion);
        const rawLast = isDev ? feat.lastSeenVersionDev : feat.lastSeenVersion;
        const lastSeen = normalizeVersion(rawLast || '');
        const tutSeen = feat.tutorialSeen === true;
        if (!tutSeen) {
            return 'tour';
        }
        if (!lastSeen || compareSemver(cur, lastSeen) > 0) {
            return 'whats_new';
        }
        return 'none';
    }

    function stampLastSeenVersion(ver, isDevOverride) {
        const targetVer = normalizeVersion(ver || updaterState.localVersion || getLocalVersion());
        if (!targetVer) return;
        const isDev = typeof isDevOverride === 'boolean'
            ? isDevOverride
            : !!inspectEnvironment().isDevRepo;
        const key = isDev ? 'lastSeenVersionDev' : 'lastSeenVersion';
        const patch = {};
        patch[key] = targetVer;
        if (AG.settingsPanel && typeof AG.settingsPanel.updateFeatures === 'function') {
            AG.settingsPanel.updateFeatures(patch);
        } else if (AG.currentSettings && AG.currentSettings.features) {
            AG.currentSettings.features[key] = targetVer;
        }
    }

    function getWhatsNewData(version, langOverride, notesOverride) {
        const ver = normalizeVersion(version || updaterState.localVersion || getLocalVersion());
        const lang = (langOverride === 'id' || langOverride === 'en') ? langOverride : getUiLang();
        const table = WHATS_NEW_HIGHLIGHTS[lang] || WHATS_NEW_HIGHLIGHTS.en;
        if (table[ver]) {
            return { version: ver, lang: lang, items: table[ver].slice() };
        }
        const fallbackNotes = notesOverride
            ? formatReleaseNotePreview(notesOverride)
            : (updaterState.latest && normalizeVersion(updaterState.latest.version) === ver
                ? formatReleaseNotePreview(updaterState.latest.notes)
                : '');
        return {
            version: ver,
            lang: lang,
            items: [
                {
                    badge: 'NEW',
                    title: lang === 'id' ? ('ArkaGraph Pro v' + ver) : ('ArkaGraph Pro v' + ver),
                    desc: fallbackNotes || (lang === 'id'
                        ? 'Pembaruan stabilitas, performa, dan peningkatan alur kerja After Effects.'
                        : 'Stability, performance, and After Effects workflow improvements.'),
                    tourStep: null
                }
            ]
        };
    }

    function findTutorialStepIndex(stepId) {
        if (!stepId || !AG.tutorial || !AG.tutorial.I18N) return 0;
        const lang = getUiLang();
        const steps = (AG.tutorial.I18N[lang] && AG.tutorial.I18N[lang].steps) || [];
        for (let i = 0; i < steps.length; i++) {
            if (steps[i] && steps[i].id === stepId) return i;
        }
        return 0;
    }

    function openWhatsNewModal(opts) {
        const backdrop = document.getElementById('vault-dialog-backdrop');
        const dialog = document.getElementById('vault-dialog');
        if (!backdrop || !dialog) return;

        const lang = getUiLang();
        const isId = lang === 'id';
        const localVer = normalizeVersion((opts && opts.version) || updaterState.localVersion || getLocalVersion());
        const prevVer = normalizeVersion((opts && opts.previousVersion) || '');
        const previewOnly = !!(opts && opts.previewOnly);
        const returnToVersions = !!(opts && opts.returnToVersions);
        const data = getWhatsNewData(localVer, lang, opts && opts.notes);
        const closeIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

        const fromText = prevVer && compareSemver(localVer, prevVer) > 0
            ? (isId ? ('Diperbarui dari v' + prevVer) : ('Updated from v' + prevVer))
            : (isId ? 'Ringkasan rilis terbaru' : 'Release highlights');

        dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="ag-wn-head-meta">' +
                        '<span class="ag-wn-ver-pill">v' + data.version + '</span>' +
                        '<span class="ag-wn-from-pill">' + fromText + '</span>' +
                    '</div>' +
                    '<div class="dialog-title">' + (isId ? ('Yang Baru di v' + data.version) : ("What's New in v" + data.version)) + '</div>' +
                '</div>' +
                '<button id="ag-wn-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + closeIcon + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<div id="ag-wn-list" class="ag-wn-list"></div>' +
            '</div>' +
            '<div class="dialog-actions ag-upd-footer-actions">' +
                '<button id="ag-wn-changelog" class="dialog-btn ghost" type="button">Changelog</button>' +
                '<button id="ag-wn-tour" class="dialog-btn ghost" type="button">' + (isId ? 'Tur Cepat' : 'Quick Tour') + '</button>' +
                '<button id="ag-wn-ok" class="dialog-btn primary" type="button">' + (returnToVersions ? (isId ? 'Kembali' : 'Back') : (isId ? 'Mengerti' : 'Got it')) + '</button>' +
            '</div>';

        const listEl = document.getElementById('ag-wn-list');
        data.items.forEach(function (item) {
            const card = document.createElement('div');
            const badgeCls = item.badge === 'FIX' ? ' is-fix' : (item.badge === 'NEW' ? ' is-new' : '');
            card.className = 'ag-wn-item' + (item.tourStep ? ' is-link' : '');

            const badge = document.createElement('span');
            badge.className = 'ag-wn-badge' + badgeCls;
            badge.textContent = item.badge || 'NEW';

            const copy = document.createElement('div');
            copy.className = 'ag-wn-copy';
            const title = document.createElement('div');
            title.className = 'ag-wn-title';
            title.textContent = item.title;
            const desc = document.createElement('div');
            desc.className = 'ag-wn-desc';
            desc.textContent = item.desc;
            copy.appendChild(title);
            copy.appendChild(desc);

            card.appendChild(badge);
            card.appendChild(copy);
            if (item.tourStep) {
                card.title = isId ? 'Klik untuk lihat di tur interaktif' : 'Click to highlight in interactive tour';
                card.addEventListener('click', function () {
                    if (!previewOnly) stampLastSeenVersion(localVer);
                    backdrop.classList.add('hidden');
                    dialog.innerHTML = '';
                    if (AG.tutorial && typeof AG.tutorial.open === 'function') {
                        AG.tutorial.open(findTutorialStepIndex(item.tourStep));
                    }
                });
            }
            listEl.appendChild(card);
        });

        function dismiss() {
            if (!previewOnly) stampLastSeenVersion(localVer);
            if (returnToVersions) {
                openUpdateModal();
                return;
            }
            backdrop.classList.add('hidden');
            dialog.innerHTML = '';
        }

        document.getElementById('ag-wn-close').onclick = function () {
            if (!previewOnly) stampLastSeenVersion(localVer);
            backdrop.classList.add('hidden');
            dialog.innerHTML = '';
        };
        document.getElementById('ag-wn-ok').onclick = dismiss;
        backdrop.onclick = function (e) {
            if (e.target === backdrop) {
                if (!previewOnly) stampLastSeenVersion(localVer);
                backdrop.classList.add('hidden');
                dialog.innerHTML = '';
            }
        };
        document.getElementById('ag-wn-changelog').onclick = function () {
            openExternal(UPDATE_CONFIG.releasePageUrl + '/tag/v' + data.version);
        };
        document.getElementById('ag-wn-tour').onclick = function () {
            if (!previewOnly) stampLastSeenVersion(localVer);
            backdrop.classList.add('hidden');
            dialog.innerHTML = '';
            if (AG.tutorial && typeof AG.tutorial.open === 'function') {
                AG.tutorial.open(0);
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
                checkForUpdates({ silent: false, includeHistory: true });
            });
        }
        const whatsNewBtn = typeof document !== 'undefined' ? document.getElementById('btn-open-whats-new') : null;
        if (whatsNewBtn) {
            whatsNewBtn.addEventListener('click', function () {
                const settingsBackdrop = document.getElementById('settings-dialog-backdrop');
                if (settingsBackdrop) settingsBackdrop.classList.add('hidden');
                openWhatsNewModal({ version: updaterState.localVersion });
            });
        }
        const versionsBtn = typeof document !== 'undefined' ? document.getElementById('btn-open-versions') : null;
        if (versionsBtn) {
            versionsBtn.addEventListener('click', function () {
                const settingsBackdrop = document.getElementById('settings-dialog-backdrop');
                if (settingsBackdrop) settingsBackdrop.classList.add('hidden');
                openUpdateModal();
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
        const bugFooterBtn = typeof document !== 'undefined' ? document.getElementById('btn-settings-report-bug') : null;
        if (bugFooterBtn) {
            bugFooterBtn.addEventListener('click', function () {
                const settingsBackdrop = document.getElementById('settings-dialog-backdrop');
                if (settingsBackdrop) settingsBackdrop.classList.add('hidden');
                openBugReportModal();
            });
        }

        syncUpdateUI();
        if (typeof root.setTimeout === 'function') {
            const env = inspectEnvironment();
            const features = (AG.currentSettings && AG.currentSettings.features) ? AG.currentSettings.features : {};
            const startupAction = getStartupAction(updaterState.localVersion, features, env.isDevRepo);
            if (startupAction === 'tour' && AG.tutorial && typeof AG.tutorial.open === 'function') {
                root.setTimeout(function () {
                    AG.tutorial.open(0);
                }, 260);
            } else if (startupAction === 'whats_new') {
                const prevVer = String((env.isDevRepo ? features.lastSeenVersionDev : features.lastSeenVersion) || '');
                root.setTimeout(function () {
                    openWhatsNewModal({ version: updaterState.localVersion, previousVersion: prevVer });
                }, 260);
            }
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
        getStartupAction: getStartupAction,
        getWhatsNewData: getWhatsNewData,
        inspectEnvironment: inspectEnvironment,
        getReleaseHistory: getReleaseHistory,
        pickLatestRelease: pickLatestRelease,
        buildBugReportText: buildBugReportText,
        formatReleaseNotePreview: formatReleaseNotePreview,
        checkForUpdates: checkForUpdates,
        installUpdate: installUpdate,
        openWhatsNewModal: openWhatsNewModal,
        openUpdateModal: openUpdateModal,
        openBugReportModal: openBugReportModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
