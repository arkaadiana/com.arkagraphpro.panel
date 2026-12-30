(function (root) {
    'use strict';

    const DEVICE_CATALOG = [
        { id: 'pro-phone', label: 'Pro Phone', category: 'Mobile' },
        { id: 'ultrabook-14', label: 'Ultrabook 14', category: 'Laptop' },
        { id: 'studio-display', label: 'Studio Display', category: 'Desktop' },
        { id: 'retro-crt-tv', label: 'Retro CRT TV', category: 'Retro' }
    ];

    function getNodeModules() {
        try {
            const nodeRequire = typeof root.require === 'function' ? root.require : (typeof require === 'function' ? require : null);
            if (!nodeRequire) return null;
            return {
                fs: nodeRequire('fs'),
                path: nodeRequire('path')
            };
        } catch (e) {
            return null;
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

    function resolveMockupsBaseDir(overrideDir) {
        const node = getNodeModules();
        if (!node) return '';
        if (overrideDir && node.fs.existsSync(overrideDir)) {
            return overrideDir;
        }
        const candidates = [];
        const extRoot = getExtensionRoot();
        if (extRoot) {
            candidates.push(node.path.join(extRoot, 'assets', 'mockups'));
            candidates.push(node.path.join(extRoot, 'dist', 'assets', 'mockups'));
            candidates.push(node.path.join(extRoot, 'src', 'assets', 'mockups'));
        }
        if (typeof root.__dirname === 'string' && root.__dirname) {
            candidates.push(node.path.join(root.__dirname, 'assets', 'mockups'));
            candidates.push(node.path.join(root.__dirname, '..', 'src', 'assets', 'mockups'));
        }
        if (typeof process !== 'undefined' && typeof process.cwd === 'function') {
            candidates.push(node.path.join(process.cwd(), 'src', 'assets', 'mockups'));
            candidates.push(node.path.join(process.cwd(), 'dist', 'assets', 'mockups'));
        }
        for (let i = 0; i < candidates.length; i++) {
            if (candidates[i] && node.fs.existsSync(candidates[i])) {
                return candidates[i];
            }
        }
        return '';
    }

    function toVec3(val, fallback) {
        const fb = Array.isArray(fallback) && fallback.length === 3 ? fallback : [0, 0, 0];
        if (!Array.isArray(val) || val.length < 3) return fb.slice();
        const x = Number(val[0]);
        const y = Number(val[1]);
        const z = Number(val[2]);
        return [
            Number.isFinite(x) ? x : fb[0],
            Number.isFinite(y) ? y : fb[1],
            Number.isFinite(z) ? z : fb[2]
        ];
    }

    function detectOriginMode(originText) {
        const low = String(originText || '').toLowerCase();
        if (low.indexOf('screen centre') !== -1 || low.indexOf('screen center') !== -1) {
            return 'screen-center';
        }
        if (low.indexOf('bottom-center') !== -1 || low.indexOf('bottom center') !== -1 || low.indexOf('under base') !== -1 || low.indexOf('z=0') !== -1) {
            return 'bottom-center';
        }
        return 'origin';
    }

    function readGlbJsonChunk(node, filePath) {
        let fd = -1;
        try {
            if (typeof Buffer !== 'undefined' && typeof node.fs.openSync === 'function' && typeof node.fs.readSync === 'function') {
                fd = node.fs.openSync(filePath, 'r');
                const header = Buffer.alloc(20);
                const headRead = node.fs.readSync(fd, header, 0, 20, 0);
                if (headRead < 20 || header.readUInt32LE(0) !== 0x46546c67) return null;
                const jsonLen = header.readUInt32LE(12);
                if (!jsonLen || jsonLen > 16 * 1024 * 1024) return null;
                const jsonBuf = Buffer.alloc(jsonLen);
                const bodyRead = node.fs.readSync(fd, jsonBuf, 0, jsonLen, 20);
                if (bodyRead < jsonLen) return null;
                return JSON.parse(jsonBuf.toString('utf8'));
            }
            const buf = node.fs.readFileSync(filePath);
            if (!buf || buf.length < 20) return null;
            if (buf.readUInt32LE(0) !== 0x46546c67) return null;
            const jsonLen = buf.readUInt32LE(12);
            if (buf.length < 20 + jsonLen) return null;
            return JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
        } finally {
            if (fd >= 0 && typeof node.fs.closeSync === 'function') {
                try { node.fs.closeSync(fd); } catch (eClose) {}
            }
        }
    }

    function readGlbBboxCenterMeters(node, filePath) {
        if (!node || !filePath || !node.fs || !node.fs.existsSync(filePath)) return null;
        try {
            const gltf = readGlbJsonChunk(node, filePath);
            if (!gltf) return null;
            const nodes = Array.isArray(gltf.nodes) ? gltf.nodes : [];
            const meshes = Array.isArray(gltf.meshes) ? gltf.meshes : [];
            const accessors = Array.isArray(gltf.accessors) ? gltf.accessors : [];
            const scene = gltf.scenes && gltf.scenes[gltf.scene || 0];
            const roots = scene && Array.isArray(scene.nodes) ? scene.nodes : [];
            const min = [Infinity, Infinity, Infinity];
            const max = [-Infinity, -Infinity, -Infinity];
            let hasBounds = false;

            function walkNode(idx, ox, oy, oz) {
                const n = nodes[idx];
                if (!n) return;
                const t = Array.isArray(n.translation) ? n.translation : [0, 0, 0];
                const cx = ox + (Number(t[0]) || 0);
                const cy = oy + (Number(t[1]) || 0);
                const cz = oz + (Number(t[2]) || 0);
                if (typeof n.mesh === 'number' && meshes[n.mesh]) {
                    const prims = meshes[n.mesh].primitives || [];
                    for (let i = 0; i < prims.length; i++) {
                        const posIdx = prims[i] && prims[i].attributes ? prims[i].attributes.POSITION : undefined;
                        const acc = typeof posIdx === 'number' ? accessors[posIdx] : null;
                        if (acc && Array.isArray(acc.min) && Array.isArray(acc.max)) {
                            hasBounds = true;
                            min[0] = Math.min(min[0], cx + acc.min[0]);
                            min[1] = Math.min(min[1], cy + acc.min[1]);
                            min[2] = Math.min(min[2], cz + acc.min[2]);
                            max[0] = Math.max(max[0], cx + acc.max[0]);
                            max[1] = Math.max(max[1], cy + acc.max[1]);
                            max[2] = Math.max(max[2], cz + acc.max[2]);
                        }
                    }
                }
                if (Array.isArray(n.children)) {
                    for (let c = 0; c < n.children.length; c++) {
                        walkNode(n.children[c], cx, cy, cz);
                    }
                }
            }

            for (let r = 0; r < roots.length; r++) {
                walkNode(roots[r], 0, 0, 0);
            }
            if (!hasBounds) return null;
            return [
                (min[0] + max[0]) * 0.5,
                (min[1] + max[1]) * 0.5,
                (min[2] + max[2]) * 0.5
            ];
        } catch (e) {
            return null;
        }
    }

    function buildPartsMap(node, deviceDir, deviceId, rawParts) {
        const out = {};
        if (rawParts && typeof rawParts === 'object' && !Array.isArray(rawParts)) {
            const keys = Object.keys(rawParts);
            for (let i = 0; i < keys.length; i++) {
                const role = keys[i];
                const fileName = String(rawParts[role] || '').trim();
                if (!fileName) continue;
                const fullPath = node ? node.path.join(deviceDir, fileName) : ('assets/mockups/' + deviceId + '/' + fileName);
                const exists = node ? node.fs.existsSync(fullPath) : true;
                out[role] = {
                    role: role,
                    file: fileName,
                    path: fullPath.replace(/\\/g, '/'),
                    exists: exists,
                    bboxCenterGltfMeters: exists ? readGlbBboxCenterMeters(node, fullPath) : null
                };
            }
        }
        if (!Object.keys(out).length) {
            const defaultFile = deviceId + '.glb';
            const fullPath = node ? node.path.join(deviceDir, defaultFile) : ('assets/mockups/' + deviceId + '/' + defaultFile);
            const exists = node ? node.fs.existsSync(fullPath) : true;
            out.main = {
                role: 'main',
                file: defaultFile,
                path: fullPath.replace(/\\/g, '/'),
                exists: exists,
                bboxCenterGltfMeters: exists ? readGlbBboxCenterMeters(node, fullPath) : null
            };
        }
        return out;
    }

    function normalizeManifest(raw, deviceId, deviceDir, node) {
        const data = raw && typeof raw === 'object' ? raw : {};
        const id = String(data.deviceId || deviceId || '').trim();
        const catalogEntry = DEVICE_CATALOG.find(function (item) { return item.id === id; });
        const coord = data.coordinateSystem && typeof data.coordinateSystem === 'object' ? data.coordinateSystem : {};
        const originConvention = String(data.originConvention || coord.metadata || '').trim();
        const originMode = detectOriginMode(originConvention);
        const parts = buildPartsMap(node, deviceDir, id, data.parts);
        const partRoles = Object.keys(parts);
        const hasHinge = Array.isArray(data.hingePivotMeters) && data.hingePivotMeters.length >= 3;
        const hingePivotMeters = hasHinge ? toVec3(data.hingePivotMeters, [0, 0, 0]) : null;
        const screenLocalOffsetFromHingeMeters = Array.isArray(data.screenLocalOffsetFromHingeMeters) && data.screenLocalOffsetFromHingeMeters.length >= 3
            ? toVec3(data.screenLocalOffsetFromHingeMeters, [0, 0, 0])
            : null;
        const previewPath = node ? node.path.join(deviceDir, 'preview.png') : '';
        const previewExists = Boolean(node && previewPath && node.fs.existsSync(previewPath));
        const phys = data.screenPhysicalSizeMeters && typeof data.screenPhysicalSizeMeters === 'object'
            ? data.screenPhysicalSizeMeters
            : {};
        const lidRest = Number.isFinite(Number(data.lidRestOpenAngleDeg)) ? Number(data.lidRestOpenAngleDeg) : 90;
        const defaultOpen = Number.isFinite(Number(data.defaultOpenAngleDeg))
            ? Number(data.defaultOpenAngleDeg)
            : (Number.isFinite(Number(data.screenTiltDegX)) ? Number(data.screenTiltDegX) : lidRest);

        return {
            deviceId: id,
            label: catalogEntry ? catalogEntry.label : id,
            category: catalogEntry ? catalogEntry.category : 'Device',
            baseDir: String(deviceDir || '').replace(/\\/g, '/'),
            previewPath: previewExists ? previewPath.replace(/\\/g, '/') : ('assets/mockups/' + id + '/preview.png'),
            isMultiPart: Boolean(data.parts && typeof data.parts === 'object' && Object.keys(data.parts).length > 1),
            parts: parts,
            partRoles: partRoles,
            originConvention: originConvention,
            originMode: originMode,
            screenWidthPx: Number(data.screenWidthPx) || 1920,
            screenHeightPx: Number(data.screenHeightPx) || 1080,
            screenPhysicalSizeMeters: {
                width: Number(phys.width) || 0.1,
                height: Number(phys.height) || 0.1
            },
            screenCenterMeters: toVec3(data.screenCenterMeters, [0, 0, 0]),
            screenTiltDegX: Number.isFinite(Number(data.screenTiltDegX)) ? Number(data.screenTiltDegX) : 0,
            screenRecessMeters: Number.isFinite(Number(data.screenRecessMeters)) ? Number(data.screenRecessMeters) : 0.0017,
            screenCornerRadiusMeters: Number.isFinite(Number(data.screenCornerRadiusMeters)) ? Number(data.screenCornerRadiusMeters) : 0,
            screenObject: String(data.screenObject || 'SCREEN_BACKPLATE'),
            screenUV: String(data.screenUV || ''),
            hasHinge: hasHinge,
            hingePivotMeters: hingePivotMeters,
            hingeAxis: String(data.hingeAxis || 'X').toUpperCase(),
            lidRestOpenAngleDeg: lidRest,
            defaultOpenAngleDeg: defaultOpen,
            screenLocalOffsetFromHingeMeters: screenLocalOffsetFromHingeMeters,
            bodySizeMeters: data.bodySizeMeters || null,
            standFootprintMeters: data.standFootprintMeters || null,
            totalHeightMeters: Number(data.totalHeightMeters) || 0,
            footHeightMeters: Number(data.footHeightMeters) || 0,
            triangleCount: Number(data.triangleCount) || 0,
            coordinateSystem: coord
        };
    }

    function loadDeviceManifest(deviceId, baseDirOverride) {
        const node = getNodeModules();
        if (!node || !deviceId) return null;
        const baseDir = resolveMockupsBaseDir(baseDirOverride);
        if (!baseDir) return null;
        const deviceDir = node.path.join(baseDir, String(deviceId).trim());
        const metaPath = node.path.join(deviceDir, 'meta.json');
        if (!node.fs.existsSync(metaPath)) return null;
        try {
            const rawText = node.fs.readFileSync(metaPath, 'utf8');
            const parsed = JSON.parse(rawText);
            return normalizeManifest(parsed, deviceId, deviceDir, node);
        } catch (e) {
            return null;
        }
    }

    function loadAllManifests(baseDirOverride) {
        const node = getNodeModules();
        const baseDir = resolveMockupsBaseDir(baseDirOverride);
        if (!node || !baseDir || !node.fs.existsSync(baseDir)) return [];
        const out = [];
        const seen = {};
        for (let i = 0; i < DEVICE_CATALOG.length; i++) {
            const id = DEVICE_CATALOG[i].id;
            const manifest = loadDeviceManifest(id, baseDir);
            if (manifest) {
                out.push(manifest);
                seen[id] = true;
            }
        }
        try {
            const entries = node.fs.readdirSync(baseDir, { withFileTypes: true });
            for (let i = 0; i < entries.length; i++) {
                const ent = entries[i];
                const isDir = typeof ent.isDirectory === 'function'
                    ? ent.isDirectory()
                    : node.fs.statSync(node.path.join(baseDir, ent.name)).isDirectory();
                if (!isDir || seen[ent.name]) continue;
                const extra = loadDeviceManifest(ent.name, baseDir);
                if (extra) out.push(extra);
            }
        } catch (e) {}
        return out;
    }

    async function loadAllManifestsAsync(baseDirOverride) {
        const syncList = loadAllManifests(baseDirOverride);
        if (syncList && syncList.length) return syncList;
        if (typeof root.fetch !== 'function') return [];
        const loaded = [];
        for (let i = 0; i < DEVICE_CATALOG.length; i++) {
            const id = DEVICE_CATALOG[i].id;
            try {
                const res = await root.fetch('assets/mockups/' + encodeURIComponent(id) + '/meta.json');
                if (!res || !res.ok) continue;
                const parsed = await res.json();
                loaded.push(normalizeManifest(parsed, id, 'assets/mockups/' + id, null));
            } catch (eFetch) {}
        }
        return loaded;
    }

    root.ArkaGraphMockupManifest = {
        DEVICE_CATALOG: DEVICE_CATALOG.slice(),
        resolveMockupsBaseDir: resolveMockupsBaseDir,
        loadDeviceManifest: loadDeviceManifest,
        loadAllManifests: loadAllManifests,
        loadAllManifestsAsync: loadAllManifestsAsync,
        normalizeManifest: normalizeManifest
    };
})(typeof window !== 'undefined' ? window : globalThis);
