(function (root) {
    'use strict';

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

    function ensureDirRecursive(fs, path, targetDir) {
        if (!targetDir || fs.existsSync(targetDir)) return;
        const parent = path.dirname(targetDir);
        if (parent && parent !== targetDir && !fs.existsSync(parent)) {
            ensureDirRecursive(fs, path, parent);
        }
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir);
        }
    }

    function ensureRoot(rootPath) {
        const node = getNodeModules();
        if (!node || !rootPath) return false;
        try {
            ensureDirRecursive(node.fs, node.path, rootPath);
            return true;
        } catch (e) {
            return false;
        }
    }

    function slugify(name) {
        const raw = String(name || '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
        return raw || 'asset';
    }

    function sanitizeCategoryName(category) {
        const clean = String(category || 'Motion')
            .replace(/[\\/:*?"<>|]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        return clean || 'Motion';
    }

    function normalizePathForAE(p) {
        return String(p || '').replace(/\\/g, '/');
    }

    function resolveUniqueAssetDir(rootPath, category, slug) {
        const node = getNodeModules();
        if (!node) return null;
        const safeCategory = sanitizeCategoryName(category);
        const safeSlug = slugify(slug);
        const categoryDir = node.path.join(rootPath, safeCategory);
        ensureDirRecursive(node.fs, node.path, categoryDir);
        let folderName = safeSlug;
        let candidate = node.path.join(categoryDir, folderName);
        let counter = 1;
        while (node.fs.existsSync(candidate) && counter < 1000) {
            folderName = safeSlug + '_' + counter;
            candidate = node.path.join(categoryDir, folderName);
            counter++;
        }
        return {
            category: safeCategory,
            categoryDir: categoryDir,
            assetDir: candidate,
            folderName: folderName
        };
    }

    function toFileUrl(filePath, mtimeMs) {
        if (!filePath) return '';
        let normalized = String(filePath).replace(/\\/g, '/');
        if (!normalized.startsWith('/')) {
            normalized = '/' + normalized;
        }
        const suffix = mtimeMs ? ('?v=' + Math.round(mtimeMs)) : '';
        return 'file://' + encodeURI(normalized) + suffix;
    }

    function buildAssetRecord(fs, path, rootPath, assetDir, meta) {
        const aepFile = meta.aepFile || 'asset.aep';
        const thumbFile = meta.thumbnail || 'preview.png';
        const aepPath = path.join(assetDir, aepFile);
        const thumbPath = path.join(assetDir, thumbFile);
        let thumbUrl = '';
        let mtimeMs = 0;
        if (fs.existsSync(thumbPath)) {
            try {
                mtimeMs = fs.statSync(thumbPath).mtimeMs || Date.now();
                thumbUrl = toFileUrl(thumbPath, mtimeMs);
            } catch (eStat) {
                thumbUrl = toFileUrl(thumbPath, Date.now());
            }
        }
        const rel = path.relative(rootPath, assetDir).replace(/\\/g, '/');
        const category = sanitizeCategoryName(meta.category || rel.split('/')[0] || 'Motion');
        const comp = meta.comp && typeof meta.comp === 'object' ? meta.comp : {};
        return {
            id: meta.id || rel,
            name: String(meta.name || path.basename(assetDir)),
            category: category,
            tags: Array.isArray(meta.tags) ? meta.tags.map(function (t) { return String(t).trim(); }).filter(Boolean) : [],
            compName: String(comp.name || meta.name || path.basename(assetDir)),
            width: Number(comp.width) || 1920,
            height: Number(comp.height) || 1080,
            duration: Number(comp.duration) || 0,
            frameRate: Number(comp.frameRate) || 24,
            collectFootage: meta.collectFootage === true,
            aepFile: aepFile,
            thumbnail: thumbFile,
            assetDir: assetDir,
            aepPath: aepPath,
            thumbPath: thumbPath,
            thumbUrl: thumbUrl,
            createdAt: meta.createdAt || '',
            updatedAt: meta.updatedAt || meta.createdAt || ''
        };
    }

    function walkMetaDirectories(fs, path, dirPath, depth, results) {
        if (depth > 4) return;
        let entries = [];
        try {
            entries = fs.readdirSync(dirPath, { withFileTypes: true });
        } catch (eRead) {
            return;
        }
        for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            const isDir = typeof entry.isDirectory === 'function'
                ? entry.isDirectory()
                : fs.statSync(path.join(dirPath, entry.name)).isDirectory();
            if (!isDir) continue;
            if (entry.name === 'footage' || entry.name.charAt(0) === '.' || entry.name.charAt(0) === '_') continue;
            if (depth === 0 && entry.name.toLowerCase() === 'sfx') continue;
            const fullDir = path.join(dirPath, entry.name);
            const metaPath = path.join(fullDir, 'meta.json');
            if (fs.existsSync(metaPath)) {
                results.push({ assetDir: fullDir, metaPath: metaPath });
            } else {
                walkMetaDirectories(fs, path, fullDir, depth + 1, results);
            }
        }
    }

    function scanLibrary(rootPath) {
        const node = getNodeModules();
        if (!node || !rootPath) return [];
        const fs = node.fs;
        const path = node.path;
        if (!fs.existsSync(rootPath)) {
            ensureRoot(rootPath);
            return [];
        }
        const discovered = [];
        walkMetaDirectories(fs, path, rootPath, 0, discovered);
        const assets = [];
        for (let i = 0; i < discovered.length; i++) {
            const entry = discovered[i];
            try {
                const raw = fs.readFileSync(entry.metaPath, 'utf8');
                if (!raw) continue;
                const meta = JSON.parse(raw);
                assets.push(buildAssetRecord(fs, path, rootPath, entry.assetDir, meta));
            } catch (eParse) {}
        }
        assets.sort(function (a, b) {
            const ta = Date.parse(a.updatedAt || a.createdAt || 0) || 0;
            const tb = Date.parse(b.updatedAt || b.createdAt || 0) || 0;
            if (tb !== ta) return tb - ta;
            return a.name.localeCompare(b.name);
        });
        return assets;
    }

    function writeMeta(assetDir, metaObj) {
        const node = getNodeModules();
        if (!node || !assetDir) return false;
        ensureDirRecursive(node.fs, node.path, assetDir);
        const metaPath = node.path.join(assetDir, 'meta.json');
        node.fs.writeFileSync(metaPath, JSON.stringify(metaObj, null, 2), 'utf8');
        return true;
    }

    function copyDirRecursive(fs, path, srcDir, destDir) {
        ensureDirRecursive(fs, path, destDir);
        const entries = fs.readdirSync(srcDir);
        for (let i = 0; i < entries.length; i++) {
            const item = entries[i];
            const srcPath = path.join(srcDir, item);
            const destPath = path.join(destDir, item);
            if (fs.statSync(srcPath).isDirectory()) {
                copyDirRecursive(fs, path, srcPath, destPath);
            } else {
                fs.copyFileSync(srcPath, destPath);
            }
        }
    }

    function removeDirRecursive(fs, path, targetDir) {
        if (!targetDir || !fs.existsSync(targetDir)) return true;
        if (typeof fs.rmSync === 'function') {
            fs.rmSync(targetDir, { recursive: true, force: true });
            return true;
        }
        const entries = fs.readdirSync(targetDir);
        for (let i = 0; i < entries.length; i++) {
            const itemPath = path.join(targetDir, entries[i]);
            if (fs.statSync(itemPath).isDirectory()) {
                removeDirRecursive(fs, path, itemPath);
            } else {
                fs.unlinkSync(itemPath);
            }
        }
        fs.rmdirSync(targetDir);
        return true;
    }

    function moveDirectory(fs, path, fromDir, toDir) {
        try {
            fs.renameSync(fromDir, toDir);
        } catch (eRename) {
            copyDirRecursive(fs, path, fromDir, toDir);
            removeDirRecursive(fs, path, fromDir);
        }
    }

    function updateAssetMetadata(rootPath, asset, updates) {
        const node = getNodeModules();
        if (!node || !asset || !asset.assetDir) {
            throw new Error('Asset directory unavailable.');
        }
        const fs = node.fs;
        const path = node.path;
        const metaPath = path.join(asset.assetDir, 'meta.json');
        let meta = {};
        if (fs.existsSync(metaPath)) {
            meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        }

        const nextName = updates && updates.name ? String(updates.name).trim() : asset.name;
        const nextCategory = sanitizeCategoryName(updates && updates.category ? updates.category : asset.category);
        const nextTags = updates && Array.isArray(updates.tags)
            ? updates.tags.map(function (t) { return String(t).trim(); }).filter(Boolean)
            : (asset.tags || []);

        let targetDir = asset.assetDir;
        if (nextCategory !== asset.category) {
            const folderSlug = path.basename(asset.assetDir);
            const resolved = resolveUniqueAssetDir(rootPath, nextCategory, folderSlug);
            moveDirectory(fs, path, asset.assetDir, resolved.assetDir);
            targetDir = resolved.assetDir;
        }

        const rel = path.relative(rootPath, targetDir).replace(/\\/g, '/');
        meta.id = rel;
        meta.name = nextName || asset.name;
        meta.category = nextCategory;
        meta.tags = nextTags;
        meta.updatedAt = new Date().toISOString();
        if (!meta.createdAt) meta.createdAt = meta.updatedAt;

        writeMeta(targetDir, meta);
        return buildAssetRecord(fs, path, rootPath, targetDir, meta);
    }

    function replaceThumbnail(rootPath, asset, sourceImagePath) {
        const node = getNodeModules();
        if (!node || !asset || !asset.assetDir) {
            throw new Error('Asset directory unavailable.');
        }
        const fs = node.fs;
        const path = node.path;
        if (!sourceImagePath || !fs.existsSync(sourceImagePath)) {
            throw new Error('Selected thumbnail file does not exist.');
        }
        const ext = path.extname(sourceImagePath).toLowerCase();
        if (['.png', '.jpg', '.jpeg', '.webp'].indexOf(ext) === -1) {
            throw new Error('Thumbnail must be PNG, JPG, or WebP.');
        }

        const thumbFileName = 'preview' + ext;
        const destPath = path.join(asset.assetDir, thumbFileName);
        if (asset.thumbPath && asset.thumbPath !== destPath && fs.existsSync(asset.thumbPath)) {
            try { fs.unlinkSync(asset.thumbPath); } catch (eOld) {}
        }
        fs.copyFileSync(sourceImagePath, destPath);

        const metaPath = path.join(asset.assetDir, 'meta.json');
        let meta = {};
        if (fs.existsSync(metaPath)) {
            meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        }
        meta.thumbnail = thumbFileName;
        meta.updatedAt = new Date().toISOString();
        writeMeta(asset.assetDir, meta);

        return buildAssetRecord(fs, path, rootPath, asset.assetDir, meta);
    }

    function deleteAsset(assetDir) {
        const node = getNodeModules();
        if (!node || !assetDir) return false;
        removeDirRecursive(node.fs, node.path, assetDir);
        return true;
    }

    function revealInOS(targetPath) {
        const node = getNodeModules();
        if (!node || !targetPath) return false;
        const cp = node.cp;
        const os = node.os;
        const platform = os.platform();
        try {
            if (platform === 'win32') {
                cp.spawn('explorer.exe', [node.path.normalize(targetPath)], { detached: true, stdio: 'ignore' });
            } else if (platform === 'darwin') {
                cp.spawn('open', [targetPath], { detached: true, stdio: 'ignore' });
            } else {
                cp.spawn('xdg-open', [targetPath], { detached: true, stdio: 'ignore' });
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    async function pickVaultFolder(currentPath, fallbackSelectFn) {
        try {
            if (root.cep && root.cep.fs && typeof root.cep.fs.showOpenDialogEx === 'function') {
                const res = root.cep.fs.showOpenDialogEx(false, true, 'Select ArkaVault Folder', currentPath || '', []);
                if (res && res.err === 0 && Array.isArray(res.data) && res.data[0]) {
                    return res.data[0];
                }
                if (res && res.err === 0) {
                    return null;
                }
            }
        } catch (eCep) {}
        if (typeof fallbackSelectFn === 'function') {
            const picked = await fallbackSelectFn('Select ArkaVault Folder');
            if (picked && picked !== 'PREVIEW_MODE') return picked;
        }
        return null;
    }

    function pickThumbnailImage(currentPath) {
        try {
            if (root.cep && root.cep.fs && typeof root.cep.fs.showOpenDialogEx === 'function') {
                const res = root.cep.fs.showOpenDialogEx(false, false, 'Select Thumbnail Image', currentPath || '', ['png', 'jpg', 'jpeg', 'webp']);
                if (res && res.err === 0 && Array.isArray(res.data) && res.data[0]) {
                    return res.data[0];
                }
            }
        } catch (eCep) {}
        return null;
    }

    function scanCategoryFolders(rootPath) {
        const node = getNodeModules();
        if (!node || !rootPath || !node.fs.existsSync(rootPath)) return [];
        const out = [];
        try {
            const entries = node.fs.readdirSync(rootPath, { withFileTypes: true });
            for (let i = 0; i < entries.length; i++) {
                const ent = entries[i];
                const isDir = typeof ent.isDirectory === 'function'
                    ? ent.isDirectory()
                    : node.fs.statSync(node.path.join(rootPath, ent.name)).isDirectory();
                if (!isDir) continue;
                const first = ent.name.charAt(0);
                if (first === '.' || first === '_' || ent.name.toLowerCase() === 'sfx') continue;
                out.push(sanitizeCategoryName(ent.name));
            }
        } catch (e) {}
        return out;
    }

    function createCategoryFolder(rootPath, rawName) {
        const node = getNodeModules();
        const safeCategory = sanitizeCategoryName(rawName);
        if (!node || !rootPath) return { category: safeCategory, dir: '' };
        ensureRoot(rootPath);
        const catDir = node.path.join(rootPath, safeCategory);
        ensureDirRecursive(node.fs, node.path, catDir);
        return { category: safeCategory, dir: catDir };
    }

    function removeDirIfEmptyOrJunk(fs, path, dirPath) {
        if (!dirPath || !fs.existsSync(dirPath)) return false;
        let entries = [];
        try {
            entries = fs.readdirSync(dirPath);
        } catch (eRead) {
            return false;
        }
        for (let i = 0; i < entries.length; i++) {
            const name = entries[i];
            const full = path.join(dirPath, name);
            let stat = null;
            try {
                stat = fs.statSync(full);
            } catch (eStat) {
                return false;
            }
            if (stat && stat.isDirectory()) {
                if (!removeDirIfEmptyOrJunk(fs, path, full)) return false;
            } else {
                const lower = String(name || '').toLowerCase();
                if (lower === '.ds_store' || lower === 'thumbs.db' || lower === 'desktop.ini') {
                    try { fs.unlinkSync(full); } catch (eUnlink) { return false; }
                } else {
                    return false;
                }
            }
        }
        try {
            fs.rmdirSync(dirPath);
            return true;
        } catch (eRm) {
            return false;
        }
    }

    function deleteCategoryFolder(rootPath, rawName, assets, fallbackCategory) {
        const node = getNodeModules();
        const safeCategory = sanitizeCategoryName(rawName);
        const fallback = sanitizeCategoryName(fallbackCategory || 'Motion');
        let movedCount = 0;
        const remappedIds = {};

        (assets || []).forEach(function (asset) {
            if (String(asset.category || '').toLowerCase() === safeCategory.toLowerCase()) {
                const updated = updateAssetMetadata(rootPath, asset, { category: fallback });
                remappedIds[asset.id] = updated.id;
                movedCount++;
            }
        });

        if (node && rootPath && safeCategory.toLowerCase() !== 'sfx') {
            const fs = node.fs;
            const path = node.path;
            const targetDir = path.join(rootPath, safeCategory);
            removeDirIfEmptyOrJunk(fs, path, targetDir);
        }

        return { movedCount: movedCount, remappedIds: remappedIds, fallbackCategory: fallback };
    }

    root.ArkaGraphVaultFS = {
        ensureRoot: ensureRoot,
        slugify: slugify,
        sanitizeCategoryName: sanitizeCategoryName,
        normalizePathForAE: normalizePathForAE,
        resolveUniqueAssetDir: resolveUniqueAssetDir,
        scanLibrary: scanLibrary,
        scanCategoryFolders: scanCategoryFolders,
        createCategoryFolder: createCategoryFolder,
        deleteCategoryFolder: deleteCategoryFolder,
        writeMeta: writeMeta,
        updateAssetMetadata: updateAssetMetadata,
        replaceThumbnail: replaceThumbnail,
        deleteAsset: deleteAsset,
        revealInOS: revealInOS,
        pickVaultFolder: pickVaultFolder,
        pickThumbnailImage: pickThumbnailImage
    };
})(typeof window !== 'undefined' ? window : globalThis);
