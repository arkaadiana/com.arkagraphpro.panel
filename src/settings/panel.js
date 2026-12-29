(function (root) {
    'use strict';

    const storage = root.ArkaGraphSettingsStorage;

    const THEMES = [
        {
            id: 'carbon',
            label: 'Carbon',
            note: 'Graphite studio surface.',
            colors: {
                bg0: '#0f1215',
                bg1: '#15191d',
                bg2: '#1c2127',
                bg3: '#232931',
                border: 'rgba(255, 255, 255, 0.08)',
                border2: 'rgba(255, 255, 255, 0.16)',
                text0: '#f2f4f7',
                text1: '#a4abb5',
                text2: '#68717e',
                canvasBg: '#090b0c',
                gridLine: '#1a1e23',
                gridDiagonal: '#20252c',
                gridBorder: 'rgba(255, 255, 255, 0.09)',
                presetPreviewBg: '#090b0c'
            }
        },
        {
            id: 'steel',
            label: 'Steel',
            note: 'Cool studio slate.',
            colors: {
                bg0: '#0c1218',
                bg1: '#121a22',
                bg2: '#18222d',
                bg3: '#1f2c3a',
                border: 'rgba(210, 230, 250, 0.09)',
                border2: 'rgba(210, 230, 250, 0.17)',
                text0: '#eef4f9',
                text1: '#9bb0c1',
                text2: '#64798a',
                canvasBg: '#090f14',
                gridLine: '#17222d',
                gridDiagonal: '#1e2c3a',
                gridBorder: 'rgba(210, 230, 250, 0.1)',
                presetPreviewBg: '#090f14'
            }
        },
        {
            id: 'olive',
            label: 'Olive',
            note: 'Muted tactical dark.',
            colors: {
                bg0: '#0d110d',
                bg1: '#141914',
                bg2: '#1b221a',
                bg3: '#222b21',
                border: 'rgba(225, 235, 215, 0.09)',
                border2: 'rgba(225, 235, 215, 0.17)',
                text0: '#f1f4ec',
                text1: '#a5b09c',
                text2: '#6a7464',
                canvasBg: '#090c09',
                gridLine: '#1a211a',
                gridDiagonal: '#222b22',
                gridBorder: 'rgba(225, 235, 215, 0.1)',
                presetPreviewBg: '#090c09'
            }
        }
    ];

    const ACCENTS = [
        {
            id: 'mint',
            label: 'Mint',
            colors: {
                accent: '#00c4a7',
                accent2: '#00e5c2',
                accentd: '#007a68',
                accentSoft: 'rgba(0, 196, 167, 0.16)',
                graphLine: '#00c4a7',
                graphFill: 'rgba(0, 196, 167, 0.07)',
                ghostLine: 'rgba(193, 255, 246, 0.24)',
                ghostFill: 'rgba(193, 255, 246, 0.045)',
                nodeSecondary: '#00c4a7'
            }
        },
        {
            id: 'amber',
            label: 'Amber',
            colors: {
                accent: '#f5c842',
                accent2: '#ffd96f',
                accentd: '#9f7f1e',
                accentSoft: 'rgba(245, 200, 66, 0.16)',
                graphLine: '#f5c842',
                graphFill: 'rgba(245, 200, 66, 0.08)',
                ghostLine: 'rgba(255, 227, 155, 0.24)',
                ghostFill: 'rgba(255, 227, 155, 0.045)',
                nodeSecondary: '#f5c842'
            }
        },
        {
            id: 'coral',
            label: 'Coral',
            colors: {
                accent: '#ff6b6b',
                accent2: '#ff8c8c',
                accentd: '#b94747',
                accentSoft: 'rgba(255, 107, 107, 0.16)',
                graphLine: '#ff6b6b',
                graphFill: 'rgba(255, 107, 107, 0.08)',
                ghostLine: 'rgba(255, 187, 187, 0.24)',
                ghostFill: 'rgba(255, 187, 187, 0.045)',
                nodeSecondary: '#ff6b6b'
            }
        },
        {
            id: 'cyan',
            label: 'Cyan',
            colors: {
                accent: '#34c8ff',
                accent2: '#7cdeff',
                accentd: '#187da0',
                accentSoft: 'rgba(52, 200, 255, 0.16)',
                graphLine: '#34c8ff',
                graphFill: 'rgba(52, 200, 255, 0.08)',
                ghostLine: 'rgba(175, 233, 255, 0.24)',
                ghostFill: 'rgba(175, 233, 255, 0.045)',
                nodeSecondary: '#34c8ff'
            }
        }
    ];
    const MAX_SOURCE_IMAGE_BYTES = 20 * 1024 * 1024;
    const MAX_STORED_IMAGE_BYTES = 4 * 1024 * 1024;
    const MAX_GIF_BYTES = 10 * 1024 * 1024;
    const MAX_GALLERY_ITEMS = 24;
    const MAX_GALLERY_BYTES = 64 * 1024 * 1024;
    const STILL_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

    function getBgDiskHelpers() {
        try {
            const nodeRequire = typeof root.require === 'function' ? root.require : (typeof require === 'function' ? require : null);
            if (!nodeRequire) return null;
            return {
                fs: nodeRequire('fs'),
                path: nodeRequire('path'),
                url: nodeRequire('url')
            };
        } catch (e) {
            return null;
        }
    }

    function getBackgroundsDir(node) {
        if (!node) return '';
        try {
            if (root.ArkaGraphStorageHelper && typeof root.ArkaGraphStorageHelper.getFilePath === 'function') {
                const jsonPath = root.ArkaGraphStorageHelper.getFilePath();
                if (jsonPath) return node.path.join(node.path.dirname(jsonPath), 'backgrounds');
            }
        } catch (e) {}
        try {
            if (root.AG && root.AG.csInterface && typeof root.SystemPath !== 'undefined') {
                const userData = root.AG.csInterface.getSystemPath(root.SystemPath.USER_DATA);
                if (userData) return node.path.join(userData, 'ArkaGraph', 'backgrounds');
            }
        } catch (eCep) {}
        return '';
    }

    function extFromMimeOrType(dataUrl, typeHint) {
        const m = String(dataUrl || '').match(/^data:image\/([a-z0-9+.-]+);/i);
        const sub = (m && m[1] ? m[1] : '').toLowerCase();
        if (sub === 'jpeg' || sub === 'jpg') return 'jpg';
        if (sub === 'png') return 'png';
        if (sub === 'webp') return 'webp';
        if (sub === 'gif' || typeHint === 'gif') return 'gif';
        return 'png';
    }

    function saveDataUrlToDisk(id, dataUrl, typeHint) {
        const node = getBgDiskHelpers();
        if (!node || !dataUrl || String(dataUrl).indexOf('data:image/') !== 0) return null;
        const dir = getBackgroundsDir(node);
        if (!dir) return null;
        try {
            if (!node.fs.existsSync(dir)) node.fs.mkdirSync(dir, { recursive: true });
            const commaIdx = dataUrl.indexOf(',');
            if (commaIdx === -1) return null;
            const b64 = dataUrl.slice(commaIdx + 1);
            const buf = Buffer.from(b64, 'base64');
            if (!buf || buf.length === 0) return null;
            const ext = extFromMimeOrType(dataUrl, typeHint);
            const filePath = node.path.join(dir, id + '.' + ext);
            node.fs.writeFileSync(filePath, buf);
            const fileHref = (node.url && typeof node.url.pathToFileURL === 'function')
                ? node.url.pathToFileURL(filePath).href
                : ('file:///' + filePath.replace(/\\/g, '/'));
            return { dataUrl: fileHref, filePath: filePath, bytes: buf.length };
        } catch (e) {
            return null;
        }
    }

    function deleteBackgroundFile(item) {
        const node = getBgDiskHelpers();
        if (!node || !item || !item.filePath) return;
        try {
            if (node.fs.existsSync(item.filePath)) {
                node.fs.unlinkSync(item.filePath);
            }
        } catch (e) {}
    }

    function migrateBackgroundToDisk(bg) {
        if (!bg || typeof bg !== 'object') return { background: bg, changed: false };
        let changed = false;
        const migratedGallery = (Array.isArray(bg.gallery) ? bg.gallery : []).map(function (it) {
            if (!it || it.source === 'default') return it;
            if (it.dataUrl && it.dataUrl.indexOf('data:image/') === 0) {
                const disk = saveDataUrlToDisk(it.id || createBackgroundId(), it.dataUrl, it.type);
                if (disk) {
                    changed = true;
                    return Object.assign({}, it, { dataUrl: disk.dataUrl, filePath: disk.filePath, bytes: disk.bytes });
                }
            }
            return it;
        });
        let nextDataUrl = bg.dataUrl;
        let nextFilePath = bg.filePath || '';
        let nextBytes = bg.bytes || 0;
        if (bg.source !== 'default' && nextDataUrl && nextDataUrl.indexOf('data:image/') === 0) {
            const match = migratedGallery.find(function (g) { return g && g.id === bg.activeId; });
            if (match && match.filePath) {
                nextDataUrl = match.dataUrl;
                nextFilePath = match.filePath;
                nextBytes = match.bytes || nextBytes;
                changed = true;
            } else {
                const diskActive = saveDataUrlToDisk(bg.activeId || createBackgroundId(), nextDataUrl, bg.type);
                if (diskActive) {
                    nextDataUrl = diskActive.dataUrl;
                    nextFilePath = diskActive.filePath;
                    nextBytes = diskActive.bytes;
                    changed = true;
                }
            }
        }
        if (!changed) return { background: bg, changed: false };
        return {
            background: Object.assign({}, bg, {
                dataUrl: nextDataUrl,
                filePath: nextFilePath,
                bytes: nextBytes,
                gallery: migratedGallery
            }),
            changed: true
        };
    }

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function themeById(id) {
        return THEMES.find(function (theme) {
            return theme.id === id;
        }) || THEMES[0];
    }

    function accentById(id) {
        return ACCENTS.find(function (accent) {
            return accent.id === id;
        }) || ACCENTS[0];
    }

    function formatBytes(bytes) {
        if (!bytes) return '0 KB';
        if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    function estimateDataUrlBytes(dataUrl) {
        const comma = dataUrl.indexOf(',');
        if (comma === -1) return dataUrl.length;
        return Math.ceil((dataUrl.length - comma - 1) * 0.75);
    }

    function readAsDataUrl(file) {
        return new Promise(function (resolve, reject) {
            const reader = new FileReader();
            reader.onload = function () { resolve(reader.result); };
            reader.onerror = function () { reject(new Error('Unable to read file.')); };
            reader.readAsDataURL(file);
        });
    }

    function loadImage(dataUrl) {
        return new Promise(function (resolve, reject) {
            const image = new Image();
            image.onload = function () { resolve(image); };
            image.onerror = function () { reject(new Error('Unsupported image file.')); };
            image.src = dataUrl;
        });
    }

    function graphTargetSide() {
        const container = document.getElementById('canvas-container');
        const rect = container ? container.getBoundingClientRect() : { width: 320, height: 320 };
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const side = Math.max(rect.width || 320, rect.height || 320) * ratio * 2;
        return Math.max(640, Math.min(1280, Math.round(side)));
    }

    function detectImageType(file) {
        const type = (file.type || '').toLowerCase();
        const name = (file.name || '').toLowerCase();
        if (type === 'image/gif' || STILL_IMAGE_TYPES.indexOf(type) !== -1) return type;
        if (/\.gif$/.test(name)) return 'image/gif';
        if (/\.(jpe?g)$/.test(name)) return 'image/jpeg';
        if (/\.png$/.test(name)) return 'image/png';
        if (/\.webp$/.test(name)) return 'image/webp';
        return type;
    }

    function createBackgroundId() {
        return 'bg-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 100000).toString(36);
    }

    function getDefaultBackgrounds() {
        const links = Array.isArray(root.ArkaGraphBackgroundLinks) ? root.ArkaGraphBackgroundLinks : [];
        return links.filter(function (item) {
            return item && typeof item.url === 'string' && item.url;
        }).map(function (item, index) {
            return {
                id: typeof item.id === 'string' && item.id ? item.id : 'default-bg-' + index,
                dataUrl: item.url,
                type: item.type === 'gif' ? 'gif' : 'image',
                name: typeof item.name === 'string' ? item.name : 'Default Background',
                bytes: 0,
                source: 'default'
            };
        });
    }

    function userGalleryItems(gallery) {
        return Array.isArray(gallery) ? gallery.filter(function (item) {
            return item && item.source !== 'default';
        }) : [];
    }

    function visibleGallery(userGallery) {
        const defaults = getDefaultBackgrounds();
        const userItems = userGalleryItems(userGallery);
        const defaultUrls = defaults.map(function (item) { return item.dataUrl; });
        return defaults.concat(userItems.filter(function (item) {
            return defaultUrls.indexOf(item.dataUrl) === -1;
        }));
    }

    function findGalleryItem(gallery, id) {
        return gallery.find(function (item) {
            return item.id === id;
        });
    }

    function galleryBytes(gallery) {
        return gallery.reduce(function (total, item) {
            return total + (item.bytes || estimateDataUrlBytes(item.dataUrl || ''));
        }, 0);
    }

    function compactGallery(gallery, activeId) {
        const next = gallery.slice();
        while (next.length > MAX_GALLERY_ITEMS || (galleryBytes(next) > MAX_GALLERY_BYTES && next.length > 1)) {
            let removableIndex = next.length - 1;
            if (next[removableIndex].id === activeId) {
                removableIndex = Math.max(0, next.length - 2);
            }
            const removed = next.splice(removableIndex, 1)[0];
            deleteBackgroundFile(removed);
        }
        return next;
    }

    function backgroundFromItem(item, enabled) {
        return {
            enabled: enabled !== false,
            dataUrl: item ? item.dataUrl : '',
            filePath: item && item.filePath ? item.filePath : '',
            type: item ? item.type : '',
            name: item ? item.name : '',
            bytes: item ? item.bytes : 0,
            activeId: item ? item.id : '',
            source: item ? item.source || 'user' : '',
            gallery: []
        };
    }

    function withGallery(background, gallery) {
        const next = clone(background);
        next.gallery = gallery;
        return next;
    }

    function addGalleryItem(background, item) {
        const newId = createBackgroundId();
        const diskStored = saveDataUrlToDisk(newId, item.dataUrl, item.type);
        const activeItem = {
            id: newId,
            dataUrl: diskStored ? diskStored.dataUrl : item.dataUrl,
            filePath: diskStored ? diskStored.filePath : '',
            type: item.type,
            name: item.name,
            bytes: diskStored ? diskStored.bytes : item.bytes,
            source: 'user'
        };
        const existing = userGalleryItems(background.gallery);
        const deduped = existing.filter(function (galleryItem) {
            return galleryItem.dataUrl !== activeItem.dataUrl;
        });
        const gallery = compactGallery([activeItem].concat(deduped), activeItem.id);
        const next = withGallery(backgroundFromItem(activeItem, true), gallery);
        return {
            background: next,
            pruned: Math.max(0, existing.length + 1 - gallery.length)
        };
    }

    function canvasToCompressedDataUrl(canvas) {
        const qualities = [0.86, 0.8, 0.74, 0.68, 0.62, 0.56];
        let best = '';
        for (let i = 0; i < qualities.length; i++) {
            let dataUrl = canvas.toDataURL('image/webp', qualities[i]);
            if (dataUrl.indexOf('data:image/webp') !== 0) {
                dataUrl = canvas.toDataURL('image/jpeg', qualities[i]);
            }
            best = dataUrl;
            if (estimateDataUrlBytes(dataUrl) <= MAX_STORED_IMAGE_BYTES) {
                break;
            }
        }
        return best;
    }

    function compressStillImage(file) {
        if (file.size > MAX_SOURCE_IMAGE_BYTES) {
            return Promise.reject(new Error('Image is too large. Max ' + formatBytes(MAX_SOURCE_IMAGE_BYTES) + '.'));
        }

        return readAsDataUrl(file).then(function (sourceDataUrl) {
            return loadImage(sourceDataUrl).then(function (image) {
                const maxSide = graphTargetSide();
                const scale = Math.min(1, maxSide / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height));
                const width = Math.max(1, Math.round((image.naturalWidth || image.width) * scale));
                const height = Math.max(1, Math.round((image.naturalHeight || image.height) * scale));
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = width;
                canvas.height = height;
                ctx.fillStyle = '#111111';
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(image, 0, 0, width, height);

                const dataUrl = canvasToCompressedDataUrl(canvas);
                const bytes = estimateDataUrlBytes(dataUrl);
                if (bytes > MAX_STORED_IMAGE_BYTES) {
                    throw new Error('Compressed image is still too large. Try a simpler or smaller image.');
                }
                return {
                    enabled: true,
                    dataUrl: dataUrl,
                    type: 'image',
                    name: file.name || 'Image',
                    bytes: bytes
                };
            });
        });
    }

    function prepareGif(file) {
        if (file.size > MAX_GIF_BYTES) {
            return Promise.reject(new Error('GIF is too large. Max ' + formatBytes(MAX_GIF_BYTES) + '.'));
        }
        return readAsDataUrl(file).then(function (dataUrl) {
            return {
                enabled: true,
                dataUrl: dataUrl,
                type: 'gif',
                name: file.name || 'GIF',
                bytes: estimateDataUrlBytes(dataUrl)
            };
        });
    }

    function applyAppearance(settings) {
        const rootStyle = document.documentElement.style;
        const theme = themeById(settings.appearance.theme);
        const accent = accentById(settings.appearance.accent);

        Object.keys(theme.colors).forEach(function (key) {
            const cssName = key.replace(/[A-Z]/g, function (match) {
                return '-' + match.toLowerCase();
            });
            rootStyle.setProperty('--' + cssName, theme.colors[key]);
        });

        Object.keys(accent.colors).forEach(function (key) {
            const cssName = key.replace(/[A-Z]/g, function (match) {
                return '-' + match.toLowerCase();
            });
            rootStyle.setProperty('--' + cssName, accent.colors[key]);
        });

        rootStyle.setProperty('--node-primary', '#f5c842');
        rootStyle.setProperty('--node-muted', '#555555');
        rootStyle.setProperty('--guide-line', 'rgba(245, 200, 66, 0.4)');
        if (document.body) {
            document.body.classList.toggle('ag-reduced-motion', !!(settings && settings.features && settings.features.reducedMotion));
            document.body.classList.toggle('ag-sidebar-cats', !!(settings && settings.features && settings.features.categoryLayout === 'sidebar'));
        }
    }

    root.ArkaGraphSettingsPanel = function createSettingsPanel(options) {
        let settings = storage.merge(storage.defaults, options.initialSettings || {});
        const migrated = migrateBackgroundToDisk(settings.background);
        if (migrated.changed) {
            settings.background = migrated.background;
            storage.save(settings);
        }

        function persistAndNotify() {
            const saved = storage.save(settings);
            applyAppearance(settings);
            options.onChange(clone(settings));
            return saved;
        }

        function setBackgroundMessage(message, type) {
            if (!options.backgroundMessage) return;
            options.backgroundMessage.textContent = message || '';
            options.backgroundMessage.className = 'settings-bg-message' + (type ? ' ' + type : '');
        }

        function renderThemes() {
            options.themeGrid.innerHTML = '';
            THEMES.forEach(function (theme) {
                const button = document.createElement('button');
                const preview = document.createElement('div');
                const name = document.createElement('div');
                const note = document.createElement('div');

                button.type = 'button';
                button.className = 'settings-theme-card';
                if (settings.appearance.theme === theme.id) {
                    button.classList.add('active');
                }

                preview.className = 'theme-preview';
                [theme.colors.bg0, theme.colors.bg1, theme.colors.bg2, theme.colors.bg3].forEach(function (color) {
                    const swatch = document.createElement('span');
                    swatch.className = 'theme-preview-swatch';
                    swatch.style.background = color;
                    preview.appendChild(swatch);
                });

                name.className = 'settings-theme-name';
                name.textContent = theme.label;
                note.className = 'settings-theme-note';
                note.textContent = theme.note;

                button.appendChild(preview);
                button.appendChild(name);
                button.appendChild(note);
                button.addEventListener('click', function () {
                    settings.appearance.theme = theme.id;
                    renderThemes();
                    persistAndNotify();
                });

                options.themeGrid.appendChild(button);
            });
        }

        function renderAccents() {
            options.accentGrid.innerHTML = '';
            ACCENTS.forEach(function (accent) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'settings-accent-swatch';
                if (settings.appearance.accent === accent.id) {
                    button.classList.add('active');
                }
                button.style.background = accent.colors.accent;
                button.title = accent.label;
                button.setAttribute('aria-label', accent.label);
                button.addEventListener('click', function () {
                    settings.appearance.accent = accent.id;
                    renderAccents();
                    persistAndNotify();
                });
                options.accentGrid.appendChild(button);
            });
        }

        function renderToggles() {
            options.enableMirror.checked = settings.features.mirrorEnabled;
            options.enableGhost.checked = settings.features.ghostEnabled;
            if (options.reducedMotion) {
                options.reducedMotion.checked = settings.features.reducedMotion === true;
            }
            if (options.undoModeButtons) {
                const currentUndoMode = settings.features.undoMode || 'step';
                options.undoModeButtons.forEach(function (btn) {
                    btn.classList.toggle('active', btn.dataset.undoMode === currentUndoMode);
                });
            }
            if (options.categoryLayoutButtons) {
                const currentCatLayout = settings.features.categoryLayout === 'sidebar' ? 'sidebar' : 'chips';
                options.categoryLayoutButtons.forEach(function (btn) {
                    btn.classList.toggle('active', btn.dataset.catLayout === currentCatLayout);
                });
            }
            if (options.languageButtons) {
                const currentLang = settings.features.language === 'id' ? 'id' : 'en';
                options.languageButtons.forEach(function (btn) {
                    btn.classList.toggle('active', btn.dataset.langMode === currentLang);
                });
            }
            if (options.tutorialModeToggle) {
                options.tutorialModeToggle.checked = settings.features.tutorialSeen !== true;
            }
        }

        function renderBackground() {
            const bg = settings.background || {};
            const hasBackground = !!bg.dataUrl;
            const userGallery = userGalleryItems(bg.gallery);
            const gallery = visibleGallery(userGallery);
            const activeItem = findGalleryItem(gallery, bg.activeId);
            const activeIsDefault = !!(activeItem && activeItem.source === 'default');
            options.backgroundEnabled.checked = hasBackground && bg.enabled;
            options.backgroundEnabled.disabled = !hasBackground;
            options.backgroundRemove.disabled = !hasBackground || activeIsDefault;
            options.backgroundRemove.textContent = activeIsDefault ? 'Locked' : 'Remove';
            options.backgroundRemove.title = activeIsDefault ? 'Default backgrounds cannot be removed.' : 'Remove selected background';
            options.backgroundChoose.disabled = false;
            options.backgroundChoose.textContent = 'Add';
            options.backgroundPreview.classList.toggle('active', hasBackground);
            options.backgroundPreview.style.backgroundImage = hasBackground ? 'url("' + bg.dataUrl + '")' : '';

            if (options.backgroundGallery) {
                options.backgroundGallery.innerHTML = '';
                gallery.forEach(function (item) {
                    const button = document.createElement('button');
                    const label = document.createElement('span');
                    button.type = 'button';
                    button.className = 'settings-bg-thumb';
                    if (item.id === bg.activeId) {
                        button.classList.add('active');
                    }
                    if (item.source === 'default') {
                        button.classList.add('default');
                    }
                    button.style.backgroundImage = 'url("' + item.dataUrl + '")';
                    button.title = item.name || 'Background';
                    button.setAttribute('aria-label', item.name || 'Background');
                    label.className = 'settings-bg-type';
                    label.textContent = item.type === 'gif' ? 'GIF' : 'IMG';
                    button.appendChild(label);
                    button.addEventListener('click', function () {
                        const next = withGallery(backgroundFromItem(item, true), userGallery);
                        commitBackground(next, 'Background selected.');
                    });
                    options.backgroundGallery.appendChild(button);
                });
            }

            if (gallery.length) {
                setBackgroundMessage('Saved ' + userGallery.length + '/' + MAX_GALLERY_ITEMS + ' - ' + formatBytes(galleryBytes(userGallery)) + '/' + formatBytes(MAX_GALLERY_BYTES) + ' + ' + getDefaultBackgrounds().length + ' defaults', 'ok');
            } else {
                setBackgroundMessage('No background selected.', '');
            }
        }

        function commitBackground(nextBackground, successMessage) {
            const previous = clone(settings.background);
            settings.background = nextBackground;
            if (!persistAndNotify()) {
                settings.background = previous;
                storage.save(settings);
                applyAppearance(settings);
                options.onChange(clone(settings));
                renderBackground();
                setBackgroundMessage('Could not save background. Try a smaller file.', 'err');
                return;
            }
            renderBackground();
            if (successMessage) setBackgroundMessage(successMessage, 'ok');
        }

        function renderShortcuts() {
            if (!options.shortcutsList || !root.ArkaGraphShortcuts) return;
            options.shortcutsList.innerHTML = '';

            const defs = root.ArkaGraphShortcuts.DEFINITIONS;
            const currentMap = Object.assign({}, storage.defaults.shortcuts, settings.shortcuts || {});

            let currentCategory = '';
            defs.forEach(function (def) {
                if (def.category !== currentCategory) {
                    currentCategory = def.category;
                    const catHeader = document.createElement('div');
                    catHeader.className = 'shortcut-category-header';
                    catHeader.textContent = currentCategory.toUpperCase();
                    options.shortcutsList.appendChild(catHeader);
                }

                const row = document.createElement('div');
                row.className = 'shortcut-row';

                const label = document.createElement('span');
                label.className = 'shortcut-label';
                label.textContent = def.label;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'shortcut-key-btn';
                btn.dataset.shortcutId = def.id;
                btn.textContent = currentMap[def.id] || def.defaultKey;
                btn.title = 'Click to customize shortcut';

                btn.addEventListener('keydown', function (e) {
                    if (e.key === 'Escape' || e.key === 'Esc' || e.keyCode === 27 || e.which === 27) {
                        e.preventDefault();
                        e.stopPropagation();
                        root.ArkaGraphShortcuts.cancelRecording();
                        btn.classList.remove('recording');
                        btn.textContent = currentMap[def.id] || def.defaultKey;
                    }
                });

                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    if (btn.classList.contains('recording')) {
                        root.ArkaGraphShortcuts.cancelRecording();
                        btn.classList.remove('recording');
                        btn.textContent = currentMap[def.id] || def.defaultKey;
                        return;
                    }

                    options.shortcutsList.querySelectorAll('.shortcut-key-btn.recording').forEach(function (b) {
                        b.classList.remove('recording');
                        const actId = b.dataset.actionId;
                        b.textContent = currentMap[actId] || '';
                    });

                    btn.classList.add('recording');
                    btn.dataset.actionId = def.id;
                    btn.textContent = 'Press keys...';
                    btn.focus();

                    root.ArkaGraphShortcuts.startRecording(def.id, function (newKey, actionId) {
                        btn.classList.remove('recording');
                        if (newKey) {
                            if (!settings.shortcuts) settings.shortcuts = {};
                            settings.shortcuts[actionId] = newKey;
                            persistAndNotify();
                            btn.textContent = newKey;
                            btn.classList.add('flash-success');
                            setTimeout(function () { btn.classList.remove('flash-success'); }, 800);
                        } else {
                            btn.textContent = currentMap[def.id] || def.defaultKey;
                        }
                    });
                });

                row.appendChild(label);
                row.appendChild(btn);
                options.shortcutsList.appendChild(row);
            });

            const globalHint = document.createElement('div');
            globalHint.className = 'shortcut-global-hint';
            globalHint.textContent = 'Tip: Bind scripts/ArkaGraph_QuickSavePrecomp.jsx in AE Edit \u2192 Keyboard Shortcuts to trigger Vault Save even when this panel is unfocused.';
            options.shortcutsList.appendChild(globalHint);

            if (options.gesturesList && root.ArkaGraphShortcuts.GESTURES) {
                options.gesturesList.innerHTML = '';
                root.ArkaGraphShortcuts.GESTURES.forEach(function (item) {
                    const gRow = document.createElement('div');
                    gRow.className = 'gesture-row';

                    const gKey = document.createElement('kbd');
                    gKey.className = 'shortcut-kbd-mini';
                    gKey.textContent = item.gesture;

                    const gDesc = document.createElement('span');
                    gDesc.className = 'gesture-desc';
                    gDesc.textContent = item.description;

                    gRow.appendChild(gKey);
                    gRow.appendChild(gDesc);
                    options.gesturesList.appendChild(gRow);
                });
            }
        }

        function renderGuideList() {
            const listEl = document.getElementById('settings-guide-list');
            if (!listEl) return;
            listEl.innerHTML = '';
            const tut = root.ArkaGraphTutorial || (root.AG && root.AG.tutorial);
            if (!tut || !tut.I18N) return;
            const lang = (settings.features && settings.features.language === 'id') ? 'id' : 'en';
            const otherLang = lang === 'id' ? 'en' : 'id';
            const dict = tut.I18N[lang] || tut.I18N.en;
            const otherDict = tut.I18N[otherLang] || dict;
            const steps = (dict && dict.steps) || [];
            const otherSteps = (otherDict && otherDict.steps) || [];
            const showLabel = (root.AG && root.AG.i18n && typeof root.AG.i18n.t === 'function')
                ? root.AG.i18n.t('settings.guideShowBtn')
                : (lang === 'id' ? 'Lihat' : 'Show');

            const searchEl = document.getElementById('settings-guide-search');
            const countEl = document.getElementById('settings-guide-count');
            const clearBtn = document.getElementById('settings-guide-clear');
            const rawQuery = searchEl ? String(searchEl.value || '').trim().toLowerCase() : '';
            const tokens = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];
            if (clearBtn) {
                clearBtn.classList.toggle('hidden', rawQuery.length === 0);
            }

            const matched = [];
            steps.forEach(function (step, idx) {
                if (tokens.length > 0) {
                    const sibling = otherSteps[idx] || {};
                    const haystack = [
                        step.id || '',
                        step.title || '',
                        step.desc || '',
                        (step.tags || []).join(' '),
                        (step.keywords || []).join(' '),
                        sibling.title || '',
                        sibling.desc || '',
                        (sibling.tags || []).join(' '),
                        (sibling.keywords || []).join(' ')
                    ].join(' ').toLowerCase();
                    const isMatch = tokens.every(function (tk) { return haystack.indexOf(tk) !== -1; });
                    if (!isMatch) return;
                }
                matched.push({ step: step, origIdx: idx });
            });

            if (countEl) {
                countEl.textContent = String(matched.length);
            }

            if (matched.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'settings-guide-empty';
                const emptyText = (root.AG && root.AG.i18n && typeof root.AG.i18n.t === 'function')
                    ? root.AG.i18n.t('settings.guideEmpty')
                    : (lang === 'id' ? 'Panduan tidak ditemukan. Coba kata kunci lain.' : 'No matching guide found. Try another keyword.');
                empty.textContent = (emptyText && emptyText !== 'settings.guideEmpty') ? emptyText : 'No matching guide found.';
                listEl.appendChild(empty);
                return;
            }

            matched.forEach(function (entry) {
                const step = entry.step;
                const origIdx = entry.origIdx;
                const row = document.createElement('button');
                row.type = 'button';
                row.className = 'settings-guide-item';

                const num = document.createElement('span');
                num.className = 'settings-guide-num';
                num.textContent = (origIdx + 1 < 10 ? '0' : '') + (origIdx + 1);

                const copy = document.createElement('div');
                copy.className = 'settings-guide-copy';
                const title = document.createElement('div');
                title.className = 'settings-guide-name';
                title.textContent = step.title;
                const desc = document.createElement('div');
                desc.className = 'settings-guide-desc';
                desc.textContent = step.desc;
                copy.appendChild(title);
                copy.appendChild(desc);

                if (Array.isArray(step.tags) && step.tags.length) {
                    const tags = document.createElement('div');
                    tags.className = 'settings-guide-tags';
                    step.tags.slice(0, 3).forEach(function (tg) {
                        const chip = document.createElement('span');
                        chip.className = 'settings-guide-tag';
                        chip.textContent = tg;
                        tags.appendChild(chip);
                    });
                    copy.appendChild(tags);
                }

                const goBtn = document.createElement('span');
                goBtn.className = 'settings-guide-go';
                goBtn.textContent = (showLabel && showLabel !== 'settings.guideShowBtn') ? showLabel : 'Show';

                row.appendChild(num);
                row.appendChild(copy);
                row.appendChild(goBtn);

                row.addEventListener('click', function () {
                    close();
                    if (typeof tut.open === 'function') {
                        tut.open(origIdx);
                    }
                });

                listEl.appendChild(row);
            });
        }

        function render() {
            renderToggles();
            renderThemes();
            renderAccents();
            renderBackground();
            renderShortcuts();
            renderGuideList();
        }

        const settingsTabButtons = document.querySelectorAll('#settings-tab-bar .seg-btn');
        const settingsTabPanes = {
            tools: document.getElementById('settings-pane-tools'),
            theme: document.getElementById('settings-pane-theme'),
            background: document.getElementById('settings-pane-background'),
            shortcuts: document.getElementById('settings-pane-shortcuts'),
            guide: document.getElementById('settings-pane-guide')
        };
        const globalSearchInput = document.getElementById('settings-global-search');
        const globalSearchCount = document.getElementById('settings-global-search-count');
        const globalSearchClear = document.getElementById('settings-global-search-clear');
        const globalResultsEl = document.getElementById('settings-search-results');
        let activeSettingsTab = 'tools';

        function buildSettingsSearchIndex() {
            const lang = (settings.features && settings.features.language === 'id') ? 'id' : 'en';
            const entries = [
                {
                    tab: 'tools',
                    tabLabel: lang === 'id' ? 'Alat' : 'Tools',
                    title: lang === 'id' ? 'Tombol Flip Kurva' : 'Mirror Action',
                    desc: lang === 'id' ? 'Tampilkan ikon mirror/flip kurva di toolbar grafik.' : 'Show the mirror/flip graph tool in the main panel.',
                    targetSel: '#setting-enable-mirror',
                    rowClosest: '.settings-toggle',
                    keywords: 'mirror flip reverse curve kurva balik toolbar enable-mirror'
                },
                {
                    tab: 'tools',
                    tabLabel: lang === 'id' ? 'Alat' : 'Tools',
                    title: lang === 'id' ? 'Bayangan Kurva (Ghost)' : 'Reference Ghost',
                    desc: lang === 'id' ? 'Tampilkan kurva sebelumnya sebagai pembanding.' : 'Display previous curve as a ghost overlay while editing.',
                    targetSel: '#setting-enable-ghost',
                    rowClosest: '.settings-toggle',
                    keywords: 'ghost reference overlay bayangan kurva pembanding'
                },
                {
                    tab: 'tools',
                    tabLabel: lang === 'id' ? 'Alat' : 'Tools',
                    title: lang === 'id' ? 'Kurangi Animasi (Ringan)' : 'Reduced Motion',
                    desc: lang === 'id' ? 'Matikan transisi & animasi preview untuk PC low-spec.' : 'Disable UI transitions and preview animations for responsiveness.',
                    targetSel: '#setting-reduced-motion',
                    rowClosest: '.settings-toggle',
                    keywords: 'reduced motion performance low spec animation lag ringan transisi'
                },
                {
                    tab: 'tools',
                    tabLabel: lang === 'id' ? 'Alat' : 'Tools',
                    title: lang === 'id' ? 'Cakupan Undo' : 'Undo Scope',
                    desc: lang === 'id' ? 'Kembalikan per titik atau penuh sekaligus.' : 'Restore edits point-by-point or reset full curve at once.',
                    targetSel: '#settings-undo-mode',
                    rowClosest: '.settings-row-control',
                    keywords: 'undo scope per point full curve riwayat ctrl+z'
                },
                {
                    tab: 'tools',
                    tabLabel: lang === 'id' ? 'Alat' : 'Tools',
                    title: lang === 'id' ? 'Tampilan Kategori' : 'Category View',
                    desc: lang === 'id' ? 'Pilih tampilan chip atas atau sidebar folder ala AtomX.' : 'Show preset categories as Top Chips or AtomX Sidebar.',
                    targetSel: '#settings-category-layout',
                    rowClosest: '.settings-row-control',
                    keywords: 'category layout view sidebar top chips atomx tampilan kategori'
                },
                {
                    tab: 'tools',
                    tabLabel: lang === 'id' ? 'Alat' : 'Tools',
                    title: lang === 'id' ? 'Bahasa' : 'Language',
                    desc: lang === 'id' ? 'Ubah bahasa seluruh isi panel & panduan.' : 'Switch UI language between English & Indonesia.',
                    targetSel: '#settings-lang-mode',
                    rowClosest: '.settings-row-control',
                    keywords: 'language english indonesia bahasa i18n translate terjemahan'
                },
                {
                    tab: 'tools',
                    tabLabel: lang === 'id' ? 'Alat' : 'Tools',
                    title: lang === 'id' ? 'Tutorial Awal' : 'Startup Tutorial',
                    desc: lang === 'id' ? 'Tampilkan tur panah interaktif atau buka ulang panduan.' : 'Show interactive pointer tour on launch or reopen guide.',
                    targetSel: '#setting-tutorial-mode',
                    rowClosest: '.settings-row-control',
                    keywords: 'tutorial startup onboarding guide open guide tur awal bantuan'
                },
                {
                    tab: 'tools',
                    tabLabel: lang === 'id' ? 'Alat' : 'Tools',
                    title: lang === 'id' ? 'Refresh Ekstensi' : 'Refresh Extension',
                    desc: lang === 'id' ? 'Muat ulang panel dan skrip host After Effects.' : 'Reload panel UI and After Effects host scripts.',
                    targetSel: '#btn-reload-extension',
                    rowClosest: '.settings-row-control',
                    keywords: 'refresh reload restart extension jsx host muat ulang'
                },
                {
                    tab: 'tools',
                    tabLabel: lang === 'id' ? 'Alat' : 'Tools',
                    title: lang === 'id' ? 'Update Ekstensi' : 'Extension Updates',
                    desc: lang === 'id' ? 'Cek dan unduh versi terbaru ArkaGraph langsung di panel.' : 'Check and download the latest ArkaGraph release in-app.',
                    targetSel: '#btn-check-updates',
                    rowClosest: '.settings-row-control',
                    keywords: 'update upgrade version check download release autoupdate rollback bug report pembaruan versi'
                },
                {
                    tab: 'background',
                    tabLabel: lang === 'id' ? 'Latar' : 'Background',
                    title: lang === 'id' ? 'Latar Kustom Grafik' : 'Custom Graph Background',
                    desc: lang === 'id' ? 'Aktifkan, tambah gambar/GIF, atau pilih galeri latar.' : 'Enable, upload image/GIF, or pick gallery backdrop.',
                    targetSel: '#setting-bg-enabled',
                    rowClosest: '.settings-toggle',
                    keywords: 'background custom image gif wallpaper gambar latar galeri canvas'
                }
            ];

            THEMES.forEach(function (th) {
                entries.push({
                    tab: 'theme',
                    tabLabel: lang === 'id' ? 'Tema' : 'Theme',
                    title: (lang === 'id' ? 'Tema: ' : 'Theme: ') + th.label,
                    desc: th.note,
                    targetSel: '#settings-theme-grid',
                    keywords: 'theme dark palette surface preset tema warna ' + th.label + ' ' + th.note
                });
            });

            ACCENTS.forEach(function (ac) {
                entries.push({
                    tab: 'theme',
                    tabLabel: lang === 'id' ? 'Tema' : 'Theme',
                    title: (lang === 'id' ? 'Aksen: ' : 'Accent: ') + ac.label,
                    desc: lang === 'id' ? 'Warna sorotan & tombol utama panel.' : 'Primary highlight & button accent color.',
                    targetSel: '#settings-accent-grid',
                    keywords: 'accent color highlight swatch tema warna aksen ' + ac.label
                });
            });

            if (root.ArkaGraphShortcuts && Array.isArray(root.ArkaGraphShortcuts.DEFINITIONS)) {
                const currentMap = Object.assign({}, root.ArkaGraphShortcuts.getDefaultMap(), settings.shortcuts || {});
                root.ArkaGraphShortcuts.DEFINITIONS.forEach(function (def) {
                    const keyStr = currentMap[def.id] || def.defaultKey;
                    entries.push({
                        tab: 'shortcuts',
                        tabLabel: lang === 'id' ? 'Pintasan' : 'Shortcuts',
                        title: def.label,
                        desc: def.category,
                        badge: keyStr,
                        targetSel: '.shortcut-key-btn[data-shortcut-id="' + def.id + '"]',
                        rowClosest: '.shortcut-row',
                        keywords: 'shortcut keybind hotkey keyboard rebind pintasan ' + def.id + ' ' + def.category + ' ' + keyStr
                    });
                });
            }

            const tut = root.ArkaGraphTutorial || (root.AG && root.AG.tutorial);
            if (tut && tut.I18N) {
                const dict = tut.I18N[lang] || tut.I18N.en;
                const otherDict = tut.I18N[lang === 'id' ? 'en' : 'id'] || dict;
                const steps = (dict && dict.steps) || [];
                const otherSteps = (otherDict && otherDict.steps) || [];
                steps.forEach(function (step, idx) {
                    const sib = otherSteps[idx] || {};
                    entries.push({
                        tab: 'guide',
                        tabLabel: lang === 'id' ? 'Panduan' : 'Guide',
                        title: step.title,
                        desc: step.desc,
                        guideIndex: idx,
                        badge: lang === 'id' ? 'Tur' : 'Tour',
                        keywords: [
                            'guide tutorial panduan tur',
                            step.id || '',
                            (step.tags || []).join(' '),
                            (step.keywords || []).join(' '),
                            sib.title || '',
                            sib.desc || '',
                            (sib.keywords || []).join(' ')
                        ].join(' ')
                    });
                });
            }

            return entries;
        }

        function pulseHighlightElement(el) {
            if (!el) return;
            el.classList.remove('settings-search-highlight');
            void el.offsetWidth;
            el.classList.add('settings-search-highlight');
            window.setTimeout(function () {
                el.classList.remove('settings-search-highlight');
            }, 950);
        }

        function clearGlobalSearch() {
            if (globalSearchInput) globalSearchInput.value = '';
            renderGlobalSearch();
        }

        function renderGlobalSearch() {
            if (!globalSearchInput || !globalResultsEl) return;
            const raw = String(globalSearchInput.value || '').trim().toLowerCase();
            const isActive = raw.length > 0;

            if (globalSearchClear) globalSearchClear.classList.toggle('hidden', !isActive);

            if (!isActive) {
                globalResultsEl.classList.add('hidden');
                globalResultsEl.innerHTML = '';
                if (globalSearchCount) globalSearchCount.classList.add('hidden');
                switchSettingsTab(activeSettingsTab);
                return;
            }

            Object.keys(settingsTabPanes).forEach(function (key) {
                const pane = settingsTabPanes[key];
                if (pane) pane.classList.remove('active');
            });
            globalResultsEl.classList.remove('hidden');
            globalResultsEl.innerHTML = '';

            const tokens = raw.split(/\s+/).filter(Boolean);
            const allEntries = buildSettingsSearchIndex();
            const matched = allEntries.filter(function (item) {
                const hay = (item.title + ' ' + item.desc + ' ' + item.tabLabel + ' ' + (item.badge || '') + ' ' + (item.keywords || '')).toLowerCase();
                return tokens.every(function (tk) { return hay.indexOf(tk) !== -1; });
            });

            if (globalSearchCount) {
                globalSearchCount.textContent = String(matched.length);
                globalSearchCount.classList.remove('hidden');
            }

            if (matched.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'settings-guide-empty';
                const emptyMsg = (root.AG && root.AG.i18n && typeof root.AG.i18n.t === 'function')
                    ? root.AG.i18n.t('settings.globalSearchEmpty')
                    : 'No matching settings found.';
                empty.textContent = (emptyMsg && emptyMsg !== 'settings.globalSearchEmpty') ? emptyMsg : 'No matching settings found.';
                globalResultsEl.appendChild(empty);
                return;
            }

            let lastGroup = '';
            matched.forEach(function (item) {
                if (item.tabLabel !== lastGroup) {
                    lastGroup = item.tabLabel;
                    const groupHd = document.createElement('div');
                    groupHd.className = 'settings-search-group-label';
                    groupHd.textContent = lastGroup;
                    globalResultsEl.appendChild(groupHd);
                }

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'settings-search-item';

                const copy = document.createElement('div');
                copy.className = 'settings-search-copy';
                const tEl = document.createElement('div');
                tEl.className = 'settings-search-title';
                tEl.textContent = item.title;
                const dEl = document.createElement('div');
                dEl.className = 'settings-search-desc';
                dEl.textContent = item.desc;
                copy.appendChild(tEl);
                copy.appendChild(dEl);
                btn.appendChild(copy);

                const badge = document.createElement('span');
                badge.className = item.badge && item.tab === 'shortcuts' ? 'shortcut-kbd-mini' : 'settings-search-tab-pill';
                badge.textContent = item.badge || item.tabLabel;
                btn.appendChild(badge);

                btn.addEventListener('click', function () {
                    if (typeof item.guideIndex === 'number') {
                        clearGlobalSearch();
                        close();
                        const tut = root.ArkaGraphTutorial || (root.AG && root.AG.tutorial);
                        if (tut && typeof tut.open === 'function') tut.open(item.guideIndex);
                        return;
                    }
                    clearGlobalSearch();
                    if (item.tab === 'guide') renderGuideList();
                    switchSettingsTab(item.tab);
                    if (item.targetSel) {
                        const targetEl = document.querySelector(item.targetSel);
                        const highlightTarget = (targetEl && item.rowClosest)
                            ? (targetEl.closest(item.rowClosest) || targetEl)
                            : targetEl;
                        if (highlightTarget) {
                            if (typeof highlightTarget.scrollIntoView === 'function') {
                                highlightTarget.scrollIntoView({ block: 'center', inline: 'nearest' });
                            }
                            pulseHighlightElement(highlightTarget);
                        }
                    }
                });

                globalResultsEl.appendChild(btn);
            });
        }

        function switchSettingsTab(tabKey) {
            activeSettingsTab = tabKey || 'tools';
            if (globalSearchInput && globalSearchInput.value.trim()) {
                globalSearchInput.value = '';
                if (globalSearchClear) globalSearchClear.classList.add('hidden');
                if (globalSearchCount) globalSearchCount.classList.add('hidden');
                if (globalResultsEl) {
                    globalResultsEl.classList.add('hidden');
                    globalResultsEl.innerHTML = '';
                }
            }
            settingsTabButtons.forEach(function (btn) {
                btn.classList.toggle('active', btn.dataset.settingsTab === activeSettingsTab);
            });
            Object.keys(settingsTabPanes).forEach(function (key) {
                const pane = settingsTabPanes[key];
                if (pane) {
                    pane.classList.toggle('active', key === activeSettingsTab);
                }
            });
        }

        if (globalSearchInput) {
            globalSearchInput.addEventListener('input', function () {
                renderGlobalSearch();
            });
            globalSearchInput.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && globalSearchInput.value.trim()) {
                    e.preventDefault();
                    e.stopPropagation();
                    clearGlobalSearch();
                }
            });
        }
        if (globalSearchClear) {
            globalSearchClear.addEventListener('click', function () {
                clearGlobalSearch();
                if (globalSearchInput) globalSearchInput.focus();
            });
        }

        document.addEventListener('keydown', function (e) {
            if (!options.backdrop || options.backdrop.classList.contains('hidden')) return;
            if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'f') {
                if (globalSearchInput) {
                    e.preventDefault();
                    globalSearchInput.focus();
                    globalSearchInput.select();
                }
            }
        });

        settingsTabButtons.forEach(function (btn) {
            btn.addEventListener('click', function () {
                const tabKey = btn.dataset.settingsTab;
                if (tabKey === 'guide') renderGuideList();
                if (tabKey) switchSettingsTab(tabKey);
            });
        });

        const btnGuideFullTour = document.getElementById('btn-guide-full-tour');
        if (btnGuideFullTour) {
            btnGuideFullTour.addEventListener('click', function () {
                close();
                const tut = root.ArkaGraphTutorial || (root.AG && root.AG.tutorial);
                if (tut && typeof tut.open === 'function') tut.open(0);
            });
        }

        const guideSearchInput = document.getElementById('settings-guide-search');
        const guideSearchClear = document.getElementById('settings-guide-clear');
        if (guideSearchInput) {
            guideSearchInput.addEventListener('input', function () {
                renderGuideList();
            });
        }
        if (guideSearchClear) {
            guideSearchClear.addEventListener('click', function () {
                if (guideSearchInput) {
                    guideSearchInput.value = '';
                    guideSearchInput.focus();
                }
                renderGuideList();
            });
        }

        function open() {
            options.backdrop.classList.remove('hidden');
            clearGlobalSearch();
        }

        function close() {
            if (root.ArkaGraphShortcuts) {
                root.ArkaGraphShortcuts.cancelRecording();
            }
            clearGlobalSearch();
            options.backdrop.classList.add('hidden');
        }

        options.enableMirror.addEventListener('change', function () {
            settings.features.mirrorEnabled = options.enableMirror.checked;
            persistAndNotify();
        });

        options.enableGhost.addEventListener('change', function () {
            settings.features.ghostEnabled = options.enableGhost.checked;
            persistAndNotify();
        });

        if (options.reducedMotion) {
            options.reducedMotion.addEventListener('change', function () {
                settings.features.reducedMotion = options.reducedMotion.checked;
                persistAndNotify();
            });
        }

        if (options.undoModeButtons) {
            options.undoModeButtons.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    settings.features.undoMode = btn.dataset.undoMode;
                    renderToggles();
                    persistAndNotify();
                });
            });
        }

        if (options.categoryLayoutButtons) {
            options.categoryLayoutButtons.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    settings.features.categoryLayout = btn.dataset.catLayout === 'sidebar' ? 'sidebar' : 'chips';
                    renderToggles();
                    persistAndNotify();
                });
            });
        }

        if (options.languageButtons) {
            options.languageButtons.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    settings.features.language = btn.dataset.langMode === 'id' ? 'id' : 'en';
                    renderToggles();
                    persistAndNotify();
                });
            });
        }

        if (options.tutorialModeToggle) {
            options.tutorialModeToggle.addEventListener('change', function () {
                settings.features.tutorialSeen = !options.tutorialModeToggle.checked;
                renderToggles();
                persistAndNotify();
            });
        }

        options.backgroundEnabled.addEventListener('change', function () {
            if (!settings.background.dataUrl) {
                options.backgroundEnabled.checked = false;
                setBackgroundMessage('Choose a background first.', 'warn');
                return;
            }
            settings.background.enabled = options.backgroundEnabled.checked;
            persistAndNotify();
            renderBackground();
        });

        options.backgroundChoose.addEventListener('click', function () {
            options.backgroundInput.value = '';
            options.backgroundInput.click();
        });

        options.backgroundRemove.addEventListener('click', function () {
            const bg = settings.background || {};
            const gallery = userGalleryItems(bg.gallery);
            if (bg.source === 'default') {
                setBackgroundMessage('Default backgrounds are locked.', 'warn');
                renderBackground();
                return;
            }
            function doRemoveBg() {
                const activeUserItem = findGalleryItem(gallery, bg.activeId);
                if (activeUserItem) deleteBackgroundFile(activeUserItem);
                const nextGallery = gallery.filter(function (item) {
                    return item.id !== bg.activeId;
                });
                if (activeUserItem && nextGallery.length) {
                    commitBackground(withGallery(backgroundFromItem(nextGallery[0], true), nextGallery), 'Background removed.');
                } else if (activeUserItem) {
                    const emptyBackground = clone(storage.defaults.background);
                    emptyBackground.gallery = nextGallery;
                    commitBackground(emptyBackground, 'Background removed.');
                } else {
                    const emptyBackground = clone(storage.defaults.background);
                    emptyBackground.gallery = gallery;
                    commitBackground(emptyBackground, 'Background disabled.');
                }
            }
            if (root.AG && typeof root.AG.confirmModal === 'function') {
                root.AG.confirmModal({
                    title: 'Remove Background?',
                    description: 'Delete this custom background image from your gallery?',
                    confirmLabel: 'Remove',
                    tone: 'danger',
                    onConfirm: doRemoveBg
                });
            } else {
                doRemoveBg();
            }
        });

        options.backgroundInput.addEventListener('change', function () {
            const file = options.backgroundInput.files && options.backgroundInput.files[0];
            if (!file) return;

            setBackgroundMessage('Preparing background...', 'warn');

            let task = null;
            const type = detectImageType(file);
            if (type === 'image/gif') {
                task = prepareGif(file);
            } else if (STILL_IMAGE_TYPES.indexOf(type) !== -1) {
                task = compressStillImage(file);
            } else {
                setBackgroundMessage('Use PNG, JPG, WebP, or GIF.', 'err');
                return;
            }

            task.then(function (background) {
                const result = addGalleryItem(settings.background || clone(storage.defaults.background), background);
                const message = result.pruned ? 'Background saved. Old gallery item trimmed.' : 'Background saved.';
                commitBackground(result.background, message);
            }).catch(function (error) {
                setBackgroundMessage(error && error.message ? error.message : 'Unable to use that file.', 'err');
            });
        });

        options.openButton.addEventListener('click', open);
        options.closeButtons.forEach(function (button) {
            button.addEventListener('click', close);
        });

        options.backdrop.addEventListener('click', function (event) {
            if (event.target === options.backdrop) {
                close();
            }
        });

        const btnReloadExt = document.getElementById('btn-reload-extension');
        if (btnReloadExt) {
            btnReloadExt.addEventListener('click', function () {
                close();
                const reloadBackdrop = document.getElementById('reload-dialog-backdrop');
                if (reloadBackdrop) {
                    reloadBackdrop.classList.remove('closing');
                    reloadBackdrop.classList.remove('hidden');
                }
                try {
                    sessionStorage.setItem('ag_reloaded', '1');
                } catch (eSession) {}
                window.setTimeout(function () {
                    window.location.reload();
                }, 40);
            });
        }

        const btnSupport = document.getElementById('btn-support-sociabuzz');
        if (btnSupport) {
            btnSupport.addEventListener('click', function () {
                if (window.AG && typeof window.AG.openExternalLink === 'function') {
                    window.AG.openExternalLink('https://sociabuzz.com/4rrka/support');
                } else {
                    window.open('https://sociabuzz.com/4rrka/support', '_blank');
                }
            });
        }

        const btnLinkIg = document.getElementById('settings-link-ig');
        if (btnLinkIg) {
            btnLinkIg.addEventListener('click', function () {
                if (window.AG && typeof window.AG.openExternalLink === 'function') {
                    window.AG.openExternalLink('https://www.instagram.com/4rrka/');
                } else {
                    window.open('https://www.instagram.com/4rrka/', '_blank');
                }
            });
        }

        const btnLinkGithub = document.getElementById('settings-link-github');
        if (btnLinkGithub) {
            btnLinkGithub.addEventListener('click', function () {
                if (window.AG && typeof window.AG.openExternalLink === 'function') {
                    window.AG.openExternalLink('https://github.com/arkaadiana');
                } else {
                    window.open('https://github.com/arkaadiana', '_blank');
                }
            });
        }

        if (options.resetShortcuts) {
            options.resetShortcuts.addEventListener('click', function () {
                function doResetShortcuts() {
                    settings.shortcuts = clone(storage.defaults.shortcuts);
                    persistAndNotify();
                    renderShortcuts();
                    if (typeof root.AG.setStatus === 'function') {
                        root.AG.setStatus('SHORTCUTS RESET TO DEFAULT \u2713', 'ok');
                    }
                }
                if (root.AG && typeof root.AG.confirmModal === 'function') {
                    root.AG.confirmModal({
                        title: 'Reset Shortcuts?',
                        description: 'Restore all keyboard shortcuts back to factory defaults?',
                        confirmLabel: 'Reset All',
                        tone: 'danger',
                        onConfirm: doResetShortcuts
                    });
                } else {
                    doResetShortcuts();
                }
            });
        }

        document.addEventListener('click', function (e) {
            if (root.ArkaGraphShortcuts && typeof root.ArkaGraphShortcuts.isRecording === 'function' && root.ArkaGraphShortcuts.isRecording()) {
                if (!e.target.closest('.shortcut-key-btn')) {
                    root.ArkaGraphShortcuts.cancelRecording();
                    renderShortcuts();
                }
            }
        });

        applyAppearance(settings);
        render();

        return {
            getSettings: function () {
                return clone(settings);
            },
            updateFeatures: function (patch) {
                if (patch && typeof patch === 'object') {
                    Object.assign(settings.features, patch);
                    renderToggles();
                    persistAndNotify();
                }
            },
            open: open,
            close: close,
            refresh: render
        };
    };
})(window);
