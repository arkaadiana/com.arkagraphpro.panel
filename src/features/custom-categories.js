(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};
    const CLOSE_ICON_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    const memoryScopes = {};
    let activeCtxMenu = null;

    function clone(val) {
        return JSON.parse(JSON.stringify(val));
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function normalizeScopeData(raw) {
        const out = { categories: [], assignments: {}, snapshots: {} };
        if (!raw || typeof raw !== 'object') return out;
        const seen = {};
        if (Array.isArray(raw.categories)) {
            raw.categories.forEach(function (c) {
                const clean = typeof c === 'string' ? c.trim() : '';
                if (!clean) return;
                const low = clean.toLowerCase();
                if (!seen[low]) {
                    seen[low] = true;
                    out.categories.push(clean);
                }
            });
        }
        if (raw.assignments && typeof raw.assignments === 'object') {
            out.categories.forEach(function (cat) {
                const arr = raw.assignments[cat];
                out.assignments[cat] = Array.isArray(arr)
                    ? arr.map(function (id) { return String(id || '').trim(); }).filter(Boolean)
                    : [];
            });
        } else {
            out.categories.forEach(function (cat) {
                out.assignments[cat] = [];
            });
        }
        if (raw.snapshots && typeof raw.snapshots === 'object') {
            out.snapshots = clone(raw.snapshots);
        }
        return out;
    }

    function readScope(scopeKey) {
        const storage = root.ArkaGraphStorageHelper;
        if (storage && typeof storage.read === 'function') {
            return normalizeScopeData(storage.read(['customCategories', scopeKey], null));
        }
        return normalizeScopeData(memoryScopes[scopeKey]);
    }

    function writeScope(scopeKey, data) {
        const normalized = normalizeScopeData(data);
        const storage = root.ArkaGraphStorageHelper;
        if (storage && typeof storage.write === 'function') {
            storage.write(['customCategories', scopeKey], normalized);
        } else {
            memoryScopes[scopeKey] = normalized;
        }
        return normalized;
    }

    function getCategories(scopeKey) {
        return readScope(scopeKey).categories;
    }

    function getAssignments(scopeKey, catName) {
        const data = readScope(scopeKey);
        return Array.isArray(data.assignments[catName]) ? data.assignments[catName] : [];
    }

    function getCustomItems(scopeKey, catName) {
        const data = readScope(scopeKey);
        const ids = Array.isArray(data.assignments[catName]) ? data.assignments[catName] : [];
        const out = [];
        for (let i = 0; i < ids.length; i++) {
            const snap = data.snapshots && data.snapshots[ids[i]];
            if (snap) out.push(clone(snap));
        }
        return out;
    }

    function hasItem(scopeKey, catName, itemId) {
        if (!catName || !itemId) return false;
        const list = getAssignments(scopeKey, catName);
        return list.indexOf(String(itemId)) !== -1;
    }

    function createCategory(scopeKey, rawName) {
        const clean = String(rawName || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (!clean) return null;
        const data = readScope(scopeKey);
        const exists = data.categories.some(function (c) { return c.toLowerCase() === clean.toLowerCase(); });
        if (!exists) {
            data.categories.push(clean);
            if (!Array.isArray(data.assignments[clean])) data.assignments[clean] = [];
            writeScope(scopeKey, data);
        }
        return clean;
    }

    function deleteCategory(scopeKey, catName) {
        const data = readScope(scopeKey);
        data.categories = data.categories.filter(function (c) { return c !== catName; });
        delete data.assignments[catName];
        const stillUsed = {};
        data.categories.forEach(function (c) {
            (data.assignments[c] || []).forEach(function (id) { stillUsed[id] = true; });
        });
        Object.keys(data.snapshots || {}).forEach(function (id) {
            if (!stillUsed[id]) delete data.snapshots[id];
        });
        writeScope(scopeKey, data);
    }

    function toggleAssign(scopeKey, catName, itemId, itemSnapshot) {
        const idStr = String(itemId || '');
        if (!catName || !idStr) return false;
        const data = readScope(scopeKey);
        if (data.categories.indexOf(catName) === -1) {
            data.categories.push(catName);
        }
        const list = Array.isArray(data.assignments[catName]) ? data.assignments[catName].slice() : [];
        const idx = list.indexOf(idStr);
        let added = false;
        if (idx === -1) {
            list.push(idStr);
            if (itemSnapshot && typeof itemSnapshot === 'object') {
                data.snapshots[idStr] = clone(itemSnapshot);
            }
            added = true;
        } else {
            list.splice(idx, 1);
        }
        data.assignments[catName] = list;
        writeScope(scopeKey, data);
        return added;
    }

    function setAssignments(scopeKey, catName, itemIds, snapshotsMap) {
        const data = readScope(scopeKey);
        if (data.categories.indexOf(catName) === -1) data.categories.push(catName);
        const cleanIds = [];
        const seen = {};
        (itemIds || []).forEach(function (id) {
            const s = String(id || '').trim();
            if (!s || seen[s]) return;
            seen[s] = true;
            cleanIds.push(s);
            if (snapshotsMap && snapshotsMap[s]) {
                data.snapshots[s] = clone(snapshotsMap[s]);
            }
        });
        data.assignments[catName] = cleanIds;
        writeScope(scopeKey, data);
    }

    function getModalEls() {
        return {
            backdrop: document.getElementById('vault-dialog-backdrop'),
            dialog: document.getElementById('vault-dialog')
        };
    }

    function closeModal() {
        const els = getModalEls();
        if (els.backdrop) els.backdrop.classList.add('hidden');
        if (els.dialog) els.dialog.innerHTML = '';
    }

    function openCreateModal(scopeKey, existingBuiltins, onCreated) {
        const els = getModalEls();
        if (!els.backdrop || !els.dialog) return;

        const existingLower = { all: true, fav: true, '★ fav': true, recent: true, cached: true, custom: true };
        (existingBuiltins || []).forEach(function (c) {
            existingLower[String(c || '').trim().toLowerCase()] = true;
        });
        getCategories(scopeKey).forEach(function (c) {
            existingLower[c.toLowerCase()] = true;
        });

        els.dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">New Category</div>' +
                    '<div class="dialog-description">Create a custom category to organize your items.</div>' +
                '</div>' +
                '<button id="vault-modal-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + CLOSE_ICON_SVG + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<label class="vault-field-label">Category Name</label>' +
                '<input id="ag-new-cat-input" class="dialog-input" type="text" maxlength="32" placeholder="e.g. Intro, Commercial, Favorites" />' +
            '</div>' +
            '<div id="vault-modal-msg" class="dialog-message"></div>' +
            '<div class="dialog-actions">' +
                '<button id="vault-modal-cancel" class="dialog-btn ghost" type="button">Cancel</button>' +
                '<button id="vault-modal-confirm" class="dialog-btn accent" type="button">Create</button>' +
            '</div>';

        const inputEl = document.getElementById('ag-new-cat-input');
        const msgEl = document.getElementById('vault-modal-msg');

        function submit() {
            const val = String(inputEl.value || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
            if (!val) {
                msgEl.textContent = 'Enter a category name.';
                msgEl.className = 'dialog-message err';
                inputEl.focus();
                return;
            }
            if (existingLower[val.toLowerCase()]) {
                msgEl.textContent = 'Category already exists or is reserved.';
                msgEl.className = 'dialog-message err';
                inputEl.focus();
                inputEl.select();
                return;
            }
            const created = createCategory(scopeKey, val);
            closeModal();
            if (created && typeof onCreated === 'function') onCreated(created);
        }

        document.getElementById('vault-modal-close').onclick = closeModal;
        document.getElementById('vault-modal-cancel').onclick = closeModal;
        els.backdrop.onclick = function (e) {
            if (e.target === els.backdrop) closeModal();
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

    function openPickerModal(scopeKey, catName, poolItems, onSaved) {
        const els = getModalEls();
        if (!els.backdrop || !els.dialog) return;

        const items = Array.isArray(poolItems) ? poolItems : [];
        const selectedSet = {};
        getAssignments(scopeKey, catName).forEach(function (id) { selectedSet[id] = true; });
        const snapMap = {};
        items.forEach(function (it) {
            if (it && it.id && it.snapshot) snapMap[it.id] = it.snapshot;
        });

        els.dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">Add to "' + escapeHtml(catName) + '"</div>' +
                    '<div class="dialog-description">Check items to include in this custom category.</div>' +
                '</div>' +
                '<button id="vault-modal-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + CLOSE_ICON_SVG + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<input id="ag-picker-search" class="dialog-input" type="text" placeholder="Filter items..." autocomplete="off" />' +
                '<div id="ag-picker-list" class="ag-cat-picker-list"></div>' +
            '</div>' +
            '<div class="dialog-actions">' +
                '<button id="vault-modal-cancel" class="dialog-btn ghost" type="button">Cancel</button>' +
                '<button id="vault-modal-confirm" class="dialog-btn accent" type="button">Save Items</button>' +
            '</div>';

        const listEl = document.getElementById('ag-picker-list');
        const searchEl = document.getElementById('ag-picker-search');

        function renderChecklist(q) {
            if (!listEl) return;
            listEl.innerHTML = '';
            const query = String(q || '').trim().toLowerCase();
            const matched = items.filter(function (it) {
                if (!query) return true;
                return String(it.name || '').toLowerCase().indexOf(query) !== -1 ||
                       String(it.meta || '').toLowerCase().indexOf(query) !== -1;
            });
            if (matched.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'ag-cat-picker-empty';
                empty.textContent = items.length === 0 ? 'No items loaded yet in this tab.' : 'No matching items.';
                listEl.appendChild(empty);
                return;
            }
            const frag = document.createDocumentFragment();
            matched.slice(0, 120).forEach(function (it) {
                const row = document.createElement('label');
                row.className = 'ag-cat-picker-row';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = !!selectedSet[it.id];
                cb.addEventListener('change', function () {
                    if (cb.checked) selectedSet[it.id] = true;
                    else delete selectedSet[it.id];
                });
                const nameSpan = document.createElement('span');
                nameSpan.className = 'ag-cat-picker-name';
                nameSpan.textContent = it.name || it.id;
                row.appendChild(cb);
                row.appendChild(nameSpan);
                if (it.meta) {
                    const metaSpan = document.createElement('span');
                    metaSpan.className = 'ag-cat-picker-meta';
                    metaSpan.textContent = it.meta;
                    row.appendChild(metaSpan);
                }
                frag.appendChild(row);
            });
            listEl.appendChild(frag);
        }

        renderChecklist('');
        searchEl.addEventListener('input', function () {
            renderChecklist(searchEl.value);
        });

        document.getElementById('vault-modal-close').onclick = closeModal;
        document.getElementById('vault-modal-cancel').onclick = closeModal;
        els.backdrop.onclick = function (e) {
            if (e.target === els.backdrop) closeModal();
        };
        document.getElementById('vault-modal-confirm').onclick = function () {
            const nextIds = Object.keys(selectedSet);
            setAssignments(scopeKey, catName, nextIds, snapMap);
            closeModal();
            if (typeof onSaved === 'function') onSaved(nextIds.length);
        };

        els.backdrop.classList.remove('hidden');
        searchEl.focus();
    }

    function closeContextMenu() {
        if (!activeCtxMenu) return;
        const m = activeCtxMenu;
        activeCtxMenu = null;
        if (m.parentNode) m.parentNode.removeChild(m);
    }

    function openCardContextMenu(event, scopeKey, itemId, itemSnapshot, existingBuiltins, onChanged) {
        if (!event || !scopeKey || !itemId) return;
        event.preventDefault();
        event.stopPropagation();
        closeContextMenu();

        const cats = getCategories(scopeKey);
        const menu = document.createElement('div');
        menu.className = 'vault-card-menu vault-portal-menu ag-cat-ctx-menu';

        const header = document.createElement('div');
        header.className = 'ag-cat-ctx-title';
        header.textContent = 'Categories';
        menu.appendChild(header);

        cats.forEach(function (cat) {
            const isAssigned = hasItem(scopeKey, cat, itemId);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'vault-menu-item ag-cat-ctx-item' + (isAssigned ? ' is-checked' : '');
            btn.innerHTML = '<span class="ag-ctx-check">' + (isAssigned ? '\u2713' : '') + '</span><span>' + escapeHtml(cat) + '</span>';
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                const nowAdded = toggleAssign(scopeKey, cat, itemId, itemSnapshot);
                closeContextMenu();
                if (AG.setStatus) {
                    AG.setStatus((nowAdded ? 'ADDED TO ' : 'REMOVED FROM ') + cat.toUpperCase(), nowAdded ? 'ok' : '');
                }
                if (typeof onChanged === 'function') onChanged();
            });
            menu.appendChild(btn);
        });

        const addNewBtn = document.createElement('button');
        addNewBtn.type = 'button';
        addNewBtn.className = 'vault-menu-item ag-cat-ctx-add';
        addNewBtn.textContent = '+ New Category...';
        addNewBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            closeContextMenu();
            openCreateModal(scopeKey, existingBuiltins, function (created) {
                toggleAssign(scopeKey, created, itemId, itemSnapshot);
                if (AG.setStatus) AG.setStatus('ADDED TO ' + created.toUpperCase() + ' \u2713', 'ok');
                if (typeof onChanged === 'function') onChanged();
            });
        });
        menu.appendChild(addNewBtn);

        menu.style.visibility = 'hidden';
        document.body.appendChild(menu);
        activeCtxMenu = menu;

        const w = menu.offsetWidth || 138;
        const h = menu.offsetHeight || 110;
        const vw = window.innerWidth || document.documentElement.clientWidth || 360;
        const vh = window.innerHeight || document.documentElement.clientHeight || 700;
        let left = Math.round(event.clientX);
        let top = Math.round(event.clientY);
        if (left + w > vw - 8) left = Math.max(8, vw - w - 8);
        if (top + h > vh - 8) top = Math.max(8, vh - h - 8);
        menu.style.left = left + 'px';
        menu.style.top = top + 'px';
        menu.style.visibility = 'visible';
    }

    function renderCategoryButtons(containerEl, scopeKey, options) {
        if (!containerEl || !scopeKey) return;
        const opts = options || {};
        containerEl.querySelectorAll('.ag-custom-cat-btn, .ag-cat-add-btn').forEach(function (el) {
            el.remove();
        });

        const insertBeforeEl = opts.insertBeforeSelector ? containerEl.querySelector(opts.insertBeforeSelector) : null;
        const insertNode = function (node) {
            if (insertBeforeEl && insertBeforeEl.parentNode === containerEl) {
                containerEl.insertBefore(node, insertBeforeEl);
            } else {
                containerEl.appendChild(node);
            }
        };

        const cats = getCategories(scopeKey);
        cats.forEach(function (cat) {
            const customValue = 'custom:' + cat;
            const isActive = opts.activeCategory === customValue;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cat-btn ag-custom-cat-btn' + (opts.extraClass ? (' ' + opts.extraClass) : '') + (isActive ? ' active' : '');
            btn.dataset.customCat = cat;
            if (opts.shakeDataset) btn.dataset.shakeCat = customValue;

            const lbl = document.createElement('span');
            lbl.className = 'cat-label';
            lbl.textContent = cat;
            btn.appendChild(lbl);

            const count = document.createElement('span');
            count.className = 'cat-count';
            count.textContent = String(getAssignments(scopeKey, cat).length);
            btn.appendChild(count);

            const del = document.createElement('span');
            del.className = 'ag-custom-cat-del';
            del.title = 'Delete category';
            del.textContent = '\u00d7';
            del.addEventListener('click', function (e) {
                e.stopPropagation();
                function doDelete() {
                    deleteCategory(scopeKey, cat);
                    if (typeof opts.onDelete === 'function') opts.onDelete(cat);
                }
                if (typeof AG.confirmModal === 'function') {
                    AG.confirmModal({
                        title: 'Delete Category?',
                        description: 'Delete custom category "' + cat + '"? Items inside it stay in your library.',
                        confirmLabel: 'Delete',
                        tone: 'danger',
                        onConfirm: doDelete
                    });
                } else {
                    doDelete();
                }
            });
            btn.appendChild(del);

            btn.addEventListener('click', function () {
                if (typeof opts.onSelect === 'function') opts.onSelect(customValue, cat);
            });

            insertNode(btn);
        });

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'cat-btn vault-cat-add-btn ag-cat-add-btn' + (opts.extraClass ? (' ' + opts.extraClass) : '');
        addBtn.title = 'Create new category';
        addBtn.innerHTML = '<span class="cat-label">+ New</span>';
        addBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            openCreateModal(scopeKey, opts.existingBuiltins || [], function (created) {
                if (typeof opts.onCreated === 'function') opts.onCreated('custom:' + created, created);
            });
        });
        insertNode(addBtn);
    }

    function buildCustomFilterBanner(scopeKey, catName, poolProvider, onChanged, onDeleted) {
        const bar = document.createElement('div');
        bar.className = 'ag-custom-banner';

        const left = document.createElement('span');
        left.className = 'ag-custom-banner-title';
        left.textContent = catName + ' (' + getAssignments(scopeKey, catName).length + ')';

        const actions = document.createElement('div');
        actions.className = 'ag-custom-banner-actions';

        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className = 'btn-secondary ag-custom-banner-btn';
        pickBtn.textContent = '+ Add Items';
        pickBtn.addEventListener('click', function () {
            const pool = typeof poolProvider === 'function' ? poolProvider() : [];
            openPickerModal(scopeKey, catName, pool, function () {
                if (typeof onChanged === 'function') onChanged();
            });
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-danger ag-custom-banner-btn';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', function () {
            function doDelete() {
                deleteCategory(scopeKey, catName);
                if (typeof onDeleted === 'function') onDeleted(catName);
            }
            if (typeof AG.confirmModal === 'function') {
                AG.confirmModal({
                    title: 'Delete Category?',
                    description: 'Delete custom category "' + catName + '"? Items inside it stay in your library.',
                    confirmLabel: 'Delete',
                    tone: 'danger',
                    onConfirm: doDelete
                });
            } else {
                doDelete();
            }
        });

        actions.appendChild(pickBtn);
        actions.appendChild(delBtn);
        bar.appendChild(left);
        bar.appendChild(actions);
        return bar;
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('click', function (e) {
            if (!e.target.closest('.ag-cat-ctx-menu')) {
                closeContextMenu();
            }
        });
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('scroll', closeContextMenu, true);
        window.addEventListener('resize', closeContextMenu, { passive: true });
    }

    const api = {
        getCategories: getCategories,
        getAssignments: getAssignments,
        getCustomItems: getCustomItems,
        hasItem: hasItem,
        createCategory: createCategory,
        deleteCategory: deleteCategory,
        toggleAssign: toggleAssign,
        setAssignments: setAssignments,
        openCreateModal: openCreateModal,
        openPickerModal: openPickerModal,
        openCardContextMenu: openCardContextMenu,
        closeContextMenu: closeContextMenu,
        renderCategoryButtons: renderCategoryButtons,
        buildCustomFilterBanner: buildCustomFilterBanner
    };

    root.ArkaGraphCustomCategories = api;
    AG.customCats = api;
})(typeof window !== 'undefined' ? window : globalThis);
