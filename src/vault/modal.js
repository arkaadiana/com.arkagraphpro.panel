(function (root) {
    'use strict';

    const CLOSE_ICON_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function parseTagsInput(raw) {
        return String(raw || '')
            .split(',')
            .map(function (t) { return t.trim(); })
            .filter(Boolean);
    }

    function getElements() {
        return {
            backdrop: document.getElementById('vault-dialog-backdrop'),
            dialog: document.getElementById('vault-dialog')
        };
    }

    function close() {
        const els = getElements();
        if (!els.backdrop) return;
        els.backdrop.classList.add('hidden');
        if (els.dialog) els.dialog.innerHTML = '';
    }

    function isOpen() {
        const els = getElements();
        return !!(els.backdrop && !els.backdrop.classList.contains('hidden'));
    }

    function buildCategoryOptions(categories, currentCat) {
        const set = [];
        const seen = {};
        const add = function (c) {
            const clean = String(c || '').trim();
            if (!clean) return;
            const key = clean.toLowerCase();
            if (!seen[key]) {
                seen[key] = true;
                set.push(clean);
            }
        };
        (categories || []).forEach(add);
        add(currentCat);
        return set;
    }

    function openSaveModal(compInfo, prefs, existingCategories, onSubmit) {
        const els = getElements();
        if (!els.backdrop || !els.dialog) return;

        const cats = buildCategoryOptions(existingCategories, existingCategories && existingCategories[0] ? existingCategories[0] : 'Motion');
        const captureMode = (prefs && prefs.captureMode === 'midpoint') ? 'midpoint' : 'current';
        const collectFootage = !!(prefs && prefs.collectFootage);
        const canSave = !!(compInfo && compInfo.hasSavedProject);

        let catOptionsHtml = '';
        cats.forEach(function (c) {
            catOptionsHtml += '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>';
        });
        catOptionsHtml += '<option value="__custom__">+ New Category...</option>';

        els.dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">Save Precomp to Vault</div>' +
                    '<div class="dialog-description">Package composition into an isolated .aep + PNG thumbnail + meta.json.</div>' +
                '</div>' +
                '<button id="vault-modal-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + CLOSE_ICON_SVG + '</button>' +
            '</div>' +
            '<div class="vault-comp-summary">' +
                '<span class="vault-spec-chip">' + escapeHtml(compInfo.compName) + '</span>' +
                '<span class="vault-spec-chip">' + compInfo.width + 'x' + compInfo.height + '</span>' +
                '<span class="vault-spec-chip">' + Math.round(compInfo.frameRate) + ' fps</span>' +
                '<span class="vault-spec-chip">' + Number(compInfo.duration || 0).toFixed(2) + 's</span>' +
            '</div>' +
            (!canSave
                ? '<div class="dialog-conflict">' +
                    '<div class="dialog-conflict-title">Project unsaved</div>' +
                    '<div class="dialog-conflict-text">Save your After Effects project first (Ctrl+S) so Vault can restore your active session safely.</div>' +
                  '</div>'
                : '') +
            '<div class="vault-form">' +
                '<label class="vault-field-label">Asset Name</label>' +
                '<input id="vault-save-name" class="dialog-input" type="text" maxlength="64" value="' + escapeHtml(compInfo.compName) + '" />' +
                '<label class="vault-field-label">Category</label>' +
                '<select id="vault-save-cat" class="vault-select">' + catOptionsHtml + '</select>' +
                '<input id="vault-save-cat-custom" class="dialog-input hidden" type="text" maxlength="32" placeholder="Enter custom category name" />' +
                '<label class="vault-field-label">Tags (comma separated)</label>' +
                '<input id="vault-save-tags" class="dialog-input" type="text" maxlength="120" placeholder="hud, glitch, lower-third" />' +
                '<div class="vault-field-row">' +
                    '<span class="vault-field-label" style="margin:0;">Thumbnail Frame</span>' +
                    '<div class="seg-ctrl" id="vault-capture-mode">' +
                        '<button type="button" class="seg-btn' + (captureMode === 'current' ? ' active' : '') + '" data-mode="current">Current Time</button>' +
                        '<button type="button" class="seg-btn' + (captureMode === 'midpoint' ? ' active' : '') + '" data-mode="midpoint">Midpoint</button>' +
                    '</div>' +
                '</div>' +
                '<label class="settings-toggle vault-collect-toggle">' +
                    '<input id="vault-save-collect" type="checkbox"' + (collectFootage ? ' checked' : '') + ' />' +
                    '<span class="settings-toggle-ui"></span>' +
                    '<span class="settings-toggle-copy">' +
                        '<span class="settings-toggle-label">Collect Footage</span>' +
                        '<span class="settings-toggle-text">Copy external media into the asset folder and relink.</span>' +
                    '</span>' +
                '</label>' +
            '</div>' +
            '<div id="vault-modal-msg" class="dialog-message"></div>' +
            '<div class="dialog-actions">' +
                '<button id="vault-modal-cancel" class="dialog-btn ghost" type="button">Cancel</button>' +
                '<button id="vault-modal-confirm" class="dialog-btn accent" type="button"' + (!canSave ? ' disabled' : '') + '>Save to Vault</button>' +
            '</div>';

        const catSelect = document.getElementById('vault-save-cat');
        const catCustom = document.getElementById('vault-save-cat-custom');
        const nameInput = document.getElementById('vault-save-name');
        const msgEl = document.getElementById('vault-modal-msg');
        let activeCaptureMode = captureMode;

        catSelect.addEventListener('change', function () {
            const isCustom = catSelect.value === '__custom__';
            catCustom.classList.toggle('hidden', !isCustom);
            if (isCustom) catCustom.focus();
        });

        document.querySelectorAll('#vault-capture-mode .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                activeCaptureMode = btn.dataset.mode;
                document.querySelectorAll('#vault-capture-mode .seg-btn').forEach(function (b) {
                    b.classList.toggle('active', b === btn);
                });
            });
        });

        document.getElementById('vault-modal-close').onclick = close;
        document.getElementById('vault-modal-cancel').onclick = close;
        els.backdrop.onclick = function (e) {
            if (e.target === els.backdrop) close();
        };

        document.getElementById('vault-modal-confirm').onclick = function () {
            const assetName = nameInput.value.trim();
            if (!assetName) {
                msgEl.textContent = 'Enter an asset name.';
                msgEl.className = 'dialog-message err';
                nameInput.focus();
                return;
            }
            const catValue = catSelect.value === '__custom__' ? catCustom.value.trim() : catSelect.value;
            if (!catValue) {
                msgEl.textContent = 'Enter a category name.';
                msgEl.className = 'dialog-message err';
                catCustom.focus();
                return;
            }
            const tags = parseTagsInput(document.getElementById('vault-save-tags').value);
            const collect = document.getElementById('vault-save-collect').checked;
            close();
            if (typeof onSubmit === 'function') {
                onSubmit({
                    name: assetName,
                    category: catValue,
                    tags: tags,
                    captureMode: activeCaptureMode,
                    collectFootage: collect
                });
            }
        };

        els.backdrop.classList.remove('hidden');
        nameInput.focus();
        nameInput.select();
    }

    function openEditModal(asset, existingCategories, onSubmit) {
        const els = getElements();
        if (!els.backdrop || !els.dialog || !asset) return;

        const cats = buildCategoryOptions(existingCategories, asset.category);
        let catOptionsHtml = '';
        cats.forEach(function (c) {
            const selected = c === asset.category ? ' selected' : '';
            catOptionsHtml += '<option value="' + escapeHtml(c) + '"' + selected + '>' + escapeHtml(c) + '</option>';
        });
        catOptionsHtml += '<option value="__custom__">+ New Category...</option>';

        const thumbPreviewStyle = asset.thumbUrl
            ? 'background-image:url(\'' + asset.thumbUrl.replace(/'/g, '%27') + '\');'
            : '';

        els.dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">Edit Vault Asset</div>' +
                    '<div class="dialog-description">Update metadata, move category folder, or replace thumbnail.</div>' +
                '</div>' +
                '<button id="vault-modal-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + CLOSE_ICON_SVG + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<div id="vault-edit-dropzone" class="vault-thumb-dropzone" style="' + thumbPreviewStyle + '">' +
                    '<div class="vault-thumb-drop-overlay">' +
                        '<span>Drop PNG/JPG/WebP or Click to Replace Thumbnail</span>' +
                    '</div>' +
                '</div>' +
                '<input id="vault-edit-file-input" type="file" accept="image/png,image/jpeg,image/webp" hidden />' +
                '<label class="vault-field-label">Asset Name</label>' +
                '<input id="vault-edit-name" class="dialog-input" type="text" maxlength="64" value="' + escapeHtml(asset.name) + '" />' +
                '<label class="vault-field-label">Category</label>' +
                '<select id="vault-edit-cat" class="vault-select">' + catOptionsHtml + '</select>' +
                '<input id="vault-edit-cat-custom" class="dialog-input hidden" type="text" maxlength="32" placeholder="Enter custom category name" />' +
                '<label class="vault-field-label">Tags (comma separated)</label>' +
                '<input id="vault-edit-tags" class="dialog-input" type="text" maxlength="120" value="' + escapeHtml((asset.tags || []).join(', ')) + '" />' +
            '</div>' +
            '<div id="vault-modal-msg" class="dialog-message"></div>' +
            '<div class="dialog-actions">' +
                '<button id="vault-modal-cancel" class="dialog-btn ghost" type="button">Cancel</button>' +
                '<button id="vault-modal-confirm" class="dialog-btn accent" type="button">Save Changes</button>' +
            '</div>';

        let pendingThumbPath = '';
        const dropzone = document.getElementById('vault-edit-dropzone');
        const fileInput = document.getElementById('vault-edit-file-input');
        const catSelect = document.getElementById('vault-edit-cat');
        const catCustom = document.getElementById('vault-edit-cat-custom');
        const nameInput = document.getElementById('vault-edit-name');
        const msgEl = document.getElementById('vault-modal-msg');

        function stageThumbnailPath(filePath) {
            if (!filePath) return;
            if (!/\.(png|jpe?g|webp)$/i.test(filePath)) {
                msgEl.textContent = 'Unsupported format. Use PNG, JPG, or WebP.';
                msgEl.className = 'dialog-message err';
                return;
            }
            pendingThumbPath = filePath;
            let url = String(filePath).replace(/\\/g, '/');
            if (!url.startsWith('/')) url = '/' + url;
            dropzone.style.backgroundImage = 'url("file://' + encodeURI(url) + '")';
            msgEl.textContent = 'New thumbnail staged.';
            msgEl.className = 'dialog-message ok';
        }

        dropzone.addEventListener('click', function () {
            const fsMod = root.ArkaGraphVaultFS;
            if (fsMod && typeof fsMod.pickThumbnailImage === 'function') {
                const cepPicked = fsMod.pickThumbnailImage(asset.assetDir);
                if (cepPicked) {
                    stageThumbnailPath(cepPicked);
                    return;
                }
            }
            fileInput.click();
        });

        fileInput.addEventListener('change', function () {
            const f = fileInput.files && fileInput.files[0];
            if (f && f.path) stageThumbnailPath(f.path);
        });

        dropzone.addEventListener('dragover', function (e) {
            e.preventDefault();
            dropzone.classList.add('dragover');
        });
        dropzone.addEventListener('dragleave', function () {
            dropzone.classList.remove('dragover');
        });
        dropzone.addEventListener('drop', function (e) {
            e.preventDefault();
            dropzone.classList.remove('dragover');
            const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            if (f && f.path) stageThumbnailPath(f.path);
        });

        catSelect.addEventListener('change', function () {
            const isCustom = catSelect.value === '__custom__';
            catCustom.classList.toggle('hidden', !isCustom);
            if (isCustom) catCustom.focus();
        });

        document.getElementById('vault-modal-close').onclick = close;
        document.getElementById('vault-modal-cancel').onclick = close;
        els.backdrop.onclick = function (e) {
            if (e.target === els.backdrop) close();
        };

        document.getElementById('vault-modal-confirm').onclick = function () {
            const nextName = nameInput.value.trim();
            if (!nextName) {
                msgEl.textContent = 'Enter an asset name.';
                msgEl.className = 'dialog-message err';
                nameInput.focus();
                return;
            }
            const nextCat = catSelect.value === '__custom__' ? catCustom.value.trim() : catSelect.value;
            if (!nextCat) {
                msgEl.textContent = 'Enter a category name.';
                msgEl.className = 'dialog-message err';
                catCustom.focus();
                return;
            }
            const nextTags = parseTagsInput(document.getElementById('vault-edit-tags').value);
            close();
            if (typeof onSubmit === 'function') {
                onSubmit({
                    name: nextName,
                    category: nextCat,
                    tags: nextTags,
                    newThumbPath: pendingThumbPath
                });
            }
        };

        els.backdrop.classList.remove('hidden');
        nameInput.focus();
        nameInput.select();
    }

    function openDeleteModal(asset, onConfirm) {
        const els = getElements();
        if (!els.backdrop || !els.dialog || !asset) return;

        els.dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">Delete Vault Asset?</div>' +
                    '<div class="dialog-description">This permanently removes the folder, .aep, and preview from disk.</div>' +
                '</div>' +
                '<button id="vault-modal-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + CLOSE_ICON_SVG + '</button>' +
            '</div>' +
            '<div class="dialog-conflict">' +
                '<div class="dialog-conflict-title">' + escapeHtml(asset.name) + '</div>' +
                '<div class="dialog-conflict-text">' + escapeHtml(asset.assetDir) + '</div>' +
            '</div>' +
            '<div class="dialog-actions">' +
                '<button id="vault-modal-cancel" class="dialog-btn ghost" type="button">Cancel</button>' +
                '<button id="vault-modal-confirm" class="dialog-btn danger" type="button">Delete Asset</button>' +
            '</div>';

        document.getElementById('vault-modal-close').onclick = close;
        document.getElementById('vault-modal-cancel').onclick = close;
        els.backdrop.onclick = function (e) {
            if (e.target === els.backdrop) close();
        };
        document.getElementById('vault-modal-confirm').onclick = function () {
            close();
            if (typeof onConfirm === 'function') onConfirm();
        };

        els.backdrop.classList.remove('hidden');
    }

    function openCategoryModal(existingCategories, onConfirm) {
        const els = getElements();
        if (!els.backdrop || !els.dialog) return;

        const existingLower = {};
        (existingCategories || []).forEach(function (c) {
            existingLower[String(c || '').trim().toLowerCase()] = true;
        });

        els.dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">New Vault Category</div>' +
                    '<div class="dialog-description">Create a category folder inside your Vault directory.</div>' +
                '</div>' +
                '<button id="vault-modal-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + CLOSE_ICON_SVG + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<label class="vault-field-label">Category Name</label>' +
                '<input id="vault-new-cat-input" class="dialog-input" type="text" maxlength="32" placeholder="e.g. HUD, Particles, Lower Thirds" />' +
            '</div>' +
            '<div id="vault-modal-msg" class="dialog-message"></div>' +
            '<div class="dialog-actions">' +
                '<button id="vault-modal-cancel" class="dialog-btn ghost" type="button">Cancel</button>' +
                '<button id="vault-modal-confirm" class="dialog-btn accent" type="button">Create</button>' +
            '</div>';

        const inputEl = document.getElementById('vault-new-cat-input');
        const msgEl = document.getElementById('vault-modal-msg');

        function submit() {
            const val = String(inputEl.value || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
            const low = val.toLowerCase();
            if (!val) {
                msgEl.textContent = 'Enter a category name.';
                msgEl.className = 'dialog-message err';
                inputEl.focus();
                return;
            }
            if (low === 'all' || low === 'fav' || existingLower[low]) {
                msgEl.textContent = 'Category already exists or is reserved.';
                msgEl.className = 'dialog-message err';
                inputEl.focus();
                inputEl.select();
                return;
            }
            close();
            if (typeof onConfirm === 'function') onConfirm(val);
        }

        document.getElementById('vault-modal-close').onclick = close;
        document.getElementById('vault-modal-cancel').onclick = close;
        els.backdrop.onclick = function (e) {
            if (e.target === els.backdrop) close();
        };
        document.getElementById('vault-modal-confirm').onclick = submit;
        inputEl.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                submit();
            }
        });

        els.backdrop.classList.remove('hidden');
        inputEl.focus();
    }

    function openAssignCategoryModal(catName, allAssets, onConfirmIds) {
        const els = getElements();
        if (!els.backdrop || !els.dialog) return;

        els.dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">Assign to "' + escapeHtml(catName) + '"</div>' +
                    '<div class="dialog-description">Check precomps to move into this category.</div>' +
                '</div>' +
                '<button id="vault-modal-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + CLOSE_ICON_SVG + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<input id="vault-assign-search" class="dialog-input" type="text" placeholder="Filter precomps..." />' +
                '<div id="vault-assign-list" class="ag-cat-picker-list"></div>' +
            '</div>' +
            '<div class="dialog-actions">' +
                '<button id="vault-modal-cancel" class="dialog-btn ghost" type="button">Cancel</button>' +
                '<button id="vault-modal-confirm" class="dialog-btn accent" type="button">Save Selection</button>' +
            '</div>';

        const searchEl = document.getElementById('vault-assign-search');
        const listEl = document.getElementById('vault-assign-list');
        const selectedSet = {};
        (allAssets || []).forEach(function (asset) {
            if (String(asset.category || '').toLowerCase() === String(catName || '').toLowerCase()) {
                selectedSet[asset.id] = true;
            }
        });

        function renderList(query) {
            const q = String(query || '').toLowerCase().trim();
            listEl.innerHTML = '';
            const items = (allAssets || []).filter(function (asset) {
                if (!q) return true;
                return (asset.name + ' ' + asset.category + ' ' + (asset.tags || []).join(' ')).toLowerCase().indexOf(q) !== -1;
            });
            if (!items.length) {
                const empty = document.createElement('div');
                empty.className = 'ag-cat-picker-empty';
                empty.textContent = allAssets && allAssets.length ? 'No matching precomps.' : 'No saved precomps yet.';
                listEl.appendChild(empty);
                return;
            }
            const frag = document.createDocumentFragment();
            items.slice(0, 140).forEach(function (asset) {
                const row = document.createElement('label');
                row.className = 'ag-cat-picker-row';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = !!selectedSet[asset.id];
                cb.addEventListener('change', function () {
                    if (cb.checked) selectedSet[asset.id] = true;
                    else delete selectedSet[asset.id];
                });
                const textSpan = document.createElement('span');
                textSpan.className = 'ag-cat-picker-name';
                textSpan.textContent = asset.name;
                const metaSpan = document.createElement('span');
                metaSpan.className = 'ag-cat-picker-meta';
                metaSpan.textContent = asset.category;
                row.appendChild(cb);
                row.appendChild(textSpan);
                row.appendChild(metaSpan);
                frag.appendChild(row);
            });
            listEl.appendChild(frag);
        }

        renderList('');
        searchEl.addEventListener('input', function () {
            renderList(searchEl.value);
        });

        document.getElementById('vault-modal-close').onclick = close;
        document.getElementById('vault-modal-cancel').onclick = close;
        els.backdrop.onclick = function (e) {
            if (e.target === els.backdrop) close();
        };
        document.getElementById('vault-modal-confirm').onclick = function () {
            const chosenIds = Object.keys(selectedSet);
            close();
            if (typeof onConfirmIds === 'function') onConfirmIds(chosenIds);
        };

        els.backdrop.classList.remove('hidden');
        searchEl.focus();
    }

    root.ArkaGraphVaultModal = {
        openSaveModal: openSaveModal,
        openEditModal: openEditModal,
        openDeleteModal: openDeleteModal,
        openCategoryModal: openCategoryModal,
        openAssignCategoryModal: openAssignCategoryModal,
        close: close,
        isOpen: isOpen
    };
})(typeof window !== 'undefined' ? window : globalThis);
