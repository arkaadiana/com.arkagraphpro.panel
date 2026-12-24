(function (root) {
    'use strict';

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatSpecBadge(asset) {
        const h = Number(asset.height) ? (Math.round(asset.height) + 'p') : '';
        const dur = Number(asset.duration) > 0 ? (Number(asset.duration).toFixed(1) + 's') : '';
        if (h && dur) return h + ' · ' + dur;
        return h || dur || 'PRECOMP';
    }

    function collectCategories(assets, defaultCats) {
        const out = [];
        const seen = {};
        const add = function (c) {
            const clean = String(c || '').trim();
            if (!clean) return;
            const key = clean.toLowerCase();
            if (!seen[key]) {
                seen[key] = true;
                out.push(clean);
            }
        };
        (defaultCats || []).forEach(add);
        (assets || []).forEach(function (a) { add(a.category); });
        return out;
    }

    function filterAssets(assets, state, favorites) {
        const favSet = {};
        (favorites || []).forEach(function (id) { favSet[id] = true; });
        const q = String(state.search || '').toLowerCase().trim();
        const cat = state.category || 'all';
        return (assets || []).filter(function (asset) {
            if (cat === 'fav' && !favSet[asset.id]) return false;
            if (cat !== 'all' && cat !== 'fav' && asset.category.toLowerCase() !== cat.toLowerCase()) return false;
            if (q) {
                const hay = (asset.name + ' ' + asset.category + ' ' + (asset.tags || []).join(' ') + ' ' + (asset.compName || '')).toLowerCase();
                if (hay.indexOf(q) === -1) return false;
            }
            return true;
        });
    }

    function ensureShell(container, handlers) {
        if (container.dataset.vaultMounted === '1') return;
        container.dataset.vaultMounted = '1';

        container.innerHTML =
            '<div class="vault-shell">' +
                '<div class="vault-topbar">' +
                    '<button id="vault-btn-save" class="vault-primary-btn" type="button">+ SAVE PRECOMP</button>' +
                    '<button id="vault-btn-folder" class="vault-icon-btn" type="button" title="Choose Vault Folder">' +
                        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>' +
                    '</button>' +
                    '<button id="vault-btn-refresh" class="vault-icon-btn" type="button" title="Refresh Vault">' +
                        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>' +
                    '</button>' +
                '</div>' +
                '<div class="vault-search-row">' +
                    '<input id="vault-search-input" type="text" placeholder="Search assets, tags..." autocomplete="off" />' +
                    '<span id="vault-count-badge" class="vault-count-badge">0</span>' +
                '</div>' +
                '<div id="vault-category-pills" class="vault-category-pills"></div>' +
                '<div class="vault-toggle-strip">' +
                    '<label class="vault-toggle-pill" title="Insert imported comp into active timeline at CTI">' +
                        '<input id="vault-toggle-cti" type="checkbox" />' +
                        '<span>AT CTI</span>' +
                    '</label>' +
                    '<label class="vault-toggle-pill" title="Automatically run Consolidate Footage after import">' +
                        '<input id="vault-toggle-consolidate" type="checkbox" />' +
                        '<span>CONSOLIDATE</span>' +
                    '</label>' +
                    '<button id="vault-btn-import-selected" class="vault-quick-import hidden" type="button">IMPORT</button>' +
                '</div>' +
                '<div id="vault-grid-wrap" class="vault-grid-wrap">' +
                    '<div id="vault-grid" class="vault-grid"></div>' +
                '</div>' +
            '</div>';

        document.getElementById('vault-btn-save').addEventListener('click', function () {
            handlers.onSaveClick();
        });
        document.getElementById('vault-btn-folder').addEventListener('click', function () {
            handlers.onPickFolder();
        });
        document.getElementById('vault-btn-refresh').addEventListener('click', function () {
            handlers.onRefresh();
        });
        document.getElementById('vault-search-input').addEventListener('input', function (e) {
            handlers.onSearchChange(e.target.value);
        });
        document.getElementById('vault-toggle-cti').addEventListener('change', function (e) {
            handlers.onToggleCti(e.target.checked);
        });
        document.getElementById('vault-toggle-consolidate').addEventListener('change', function (e) {
            handlers.onToggleConsolidate(e.target.checked);
        });
        document.getElementById('vault-btn-import-selected').addEventListener('click', function () {
            handlers.onImportSelected();
        });

        document.addEventListener('click', function (e) {
            if (!e.target.closest('.vault-card-menu-wrap')) {
                container.querySelectorAll('.vault-card-menu').forEach(function (m) {
                    m.classList.add('hidden');
                });
            }
        });
    }

    function render(container, state, prefs, handlers) {
        if (!container) return;
        ensureShell(container, handlers);

        const folderBtn = document.getElementById('vault-btn-folder');
        if (folderBtn) folderBtn.title = 'Vault Folder: ' + (state.rootPath || '');

        const ctiToggle = document.getElementById('vault-toggle-cti');
        const consToggle = document.getElementById('vault-toggle-consolidate');
        if (ctiToggle) ctiToggle.checked = prefs.insertAtCti !== false;
        if (consToggle) consToggle.checked = prefs.autoConsolidate !== false;

        const searchEl = document.getElementById('vault-search-input');
        if (searchEl && searchEl.value !== state.search) {
            searchEl.value = state.search || '';
        }

        const pillsEl = document.getElementById('vault-category-pills');
        const allCats = collectCategories(state.assets, state.defaultCategories);
        if (pillsEl) {
            pillsEl.innerHTML = '';
            const pillList = [{ id: 'all', label: 'ALL' }, { id: 'fav', label: '\u2605 FAV' }].concat(
                allCats.map(function (c) { return { id: c, label: c.toUpperCase() }; })
            );
            pillList.forEach(function (p) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'cat-btn vault-cat-pill' + (p.id === 'fav' ? ' fav-tab' : '') + (state.category === p.id ? ' active' : '');
                btn.textContent = p.label;
                btn.addEventListener('click', function () {
                    handlers.onCategoryChange(p.id);
                });
                pillsEl.appendChild(btn);
            });
        }

        const filtered = filterAssets(state.assets, state, prefs.favorites);
        const countBadge = document.getElementById('vault-count-badge');
        if (countBadge) countBadge.textContent = String(filtered.length);

        const importSelectedBtn = document.getElementById('vault-btn-import-selected');
        if (importSelectedBtn) {
            const hasSelected = !!(state.selectedId && filtered.some(function (a) { return a.id === state.selectedId; }));
            importSelectedBtn.classList.toggle('hidden', !hasSelected);
        }

        const gridEl = document.getElementById('vault-grid');
        if (!gridEl) return;
        gridEl.innerHTML = '';

        if (!filtered.length) {
            const isFiltered = !!(state.search || state.category !== 'all');
            const emptyDiv = document.createElement('div');
            emptyDiv.className = 'vault-empty-state';
            emptyDiv.innerHTML =
                '<div class="vault-empty-title">' + (isFiltered ? 'No Matching Assets' : 'Vault Library Empty') + '</div>' +
                '<div class="vault-empty-path">' + escapeHtml(state.rootPath || '') + '</div>' +
                '<button id="vault-empty-cta" class="vault-primary-btn" type="button">' +
                    (isFiltered ? 'CLEAR FILTERS' : 'SAVE FIRST PRECOMP') +
                '</button>';
            gridEl.appendChild(emptyDiv);
            const cta = document.getElementById('vault-empty-cta');
            if (cta) {
                cta.addEventListener('click', function () {
                    if (isFiltered) {
                        handlers.onClearFilters();
                    } else {
                        handlers.onSaveClick();
                    }
                });
            }
            return;
        }

        const favMap = {};
        (prefs.favorites || []).forEach(function (id) { favMap[id] = true; });

        filtered.forEach(function (asset) {
            const card = document.createElement('div');
            const isSelected = state.selectedId === asset.id;
            const isFav = !!favMap[asset.id];
            card.className = 'vault-card' + (isSelected ? ' active' : '');
            card.title = asset.name + ' (' + asset.category + ') — Double-click to import';

            const thumbInner = asset.thumbUrl
                ? '<img class="vault-thumb-img" src="' + escapeHtml(asset.thumbUrl) + '" loading="lazy" alt="' + escapeHtml(asset.name) + '" />'
                : '<div class="vault-thumb-fallback"><span>' + escapeHtml(asset.category.toUpperCase()) + '</span></div>';

            card.innerHTML =
                '<div class="vault-thumb-wrap">' +
                    thumbInner +
                    '<button class="vault-fav-btn' + (isFav ? ' is-fav' : '') + '" type="button" title="Toggle Favorite">' + (isFav ? '\u2605' : '\u2606') + '</button>' +
                '</div>' +
                '<div class="vault-card-body">' +
                    '<div class="vault-card-title-row">' +
                        '<span class="vault-card-title">' + escapeHtml(asset.name) + '</span>' +
                        '<div class="vault-card-menu-wrap">' +
                            '<button class="vault-card-menu-btn" type="button" title="Asset Actions">\u22ee</button>' +
                            '<div class="vault-card-menu hidden">' +
                                '<button type="button" class="vault-menu-item" data-action="import">Import</button>' +
                                '<button type="button" class="vault-menu-item" data-action="edit">Edit</button>' +
                                '<button type="button" class="vault-menu-item" data-action="reveal">Reveal Folder</button>' +
                                '<button type="button" class="vault-menu-item danger" data-action="delete">Delete</button>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="vault-card-meta">' +
                        '<span class="vault-card-spec">' + escapeHtml(formatSpecBadge(asset)) + '</span>' +
                        '<span class="vault-card-cat">' + escapeHtml(asset.category) + '</span>' +
                    '</div>' +
                '</div>';

            const img = card.querySelector('.vault-thumb-img');
            if (img) {
                img.addEventListener('error', function () {
                    const wrap = img.parentElement;
                    if (wrap) {
                        img.remove();
                        const fb = document.createElement('div');
                        fb.className = 'vault-thumb-fallback';
                        fb.innerHTML = '<span>' + escapeHtml(asset.category.toUpperCase()) + '</span>';
                        wrap.insertBefore(fb, wrap.firstChild);
                    }
                });
            }

            card.querySelector('.vault-fav-btn').addEventListener('click', function (e) {
                e.stopPropagation();
                handlers.onToggleFavorite(asset);
            });

            const menuBtn = card.querySelector('.vault-card-menu-btn');
            const menuEl = card.querySelector('.vault-card-menu');
            menuBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                const wasHidden = menuEl.classList.contains('hidden');
                container.querySelectorAll('.vault-card-menu').forEach(function (m) {
                    m.classList.add('hidden');
                });
                if (wasHidden) menuEl.classList.remove('hidden');
            });

            card.querySelectorAll('.vault-menu-item').forEach(function (itemBtn) {
                itemBtn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    menuEl.classList.add('hidden');
                    const act = itemBtn.dataset.action;
                    if (act === 'import') handlers.onImportAsset(asset);
                    else if (act === 'edit') handlers.onEditAsset(asset);
                    else if (act === 'reveal') handlers.onRevealAsset(asset);
                    else if (act === 'delete') handlers.onDeleteAsset(asset);
                });
            });

            card.addEventListener('click', function () {
                handlers.onSelectAsset(asset);
            });

            card.addEventListener('dblclick', function (e) {
                if (e.target.closest('.vault-fav-btn') || e.target.closest('.vault-card-menu-wrap')) return;
                handlers.onImportAsset(asset);
            });

            gridEl.appendChild(card);
        });
    }

    root.ArkaGraphVaultRender = {
        render: render,
        collectCategories: collectCategories
    };
})(typeof window !== 'undefined' ? window : globalThis);
