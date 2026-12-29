(function (root) {
    'use strict';

    let showAllCategories = false;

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
        return h || dur || 'Precomp';
    }

    function collectCategories(assets, defaultCats, customCats, diskCats) {
        const out = [];
        const seen = {};
        const add = function (c) {
            const clean = String(c || '').trim();
            if (!clean) return;
            const key = clean.toLowerCase();
            if (key === 'all' || key === 'fav') return;
            if (!seen[key]) {
                seen[key] = true;
                out.push(clean);
            }
        };
        (defaultCats || []).forEach(add);
        (customCats || []).forEach(add);
        (diskCats || []).forEach(add);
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

    function countAssetsByCategory(assets, favorites, catId) {
        const all = assets || [];
        if (catId === 'all') return all.length;
        if (catId === 'fav') {
            const favSet = {};
            (favorites || []).forEach(function (id) { favSet[id] = true; });
            return all.filter(function (a) { return !!favSet[a.id]; }).length;
        }
        return all.filter(function (a) { return String(a.category || '').toLowerCase() === catId.toLowerCase(); }).length;
    }

    let activePortalMenu = null;

    function closePortalMenu() {
        if (!activePortalMenu) return;
        const m = activePortalMenu;
        activePortalMenu = null;
        if (m.parentNode) m.parentNode.removeChild(m);
        document.querySelectorAll('.vault-card.is-menu-open').forEach(function (c) {
            c.classList.remove('is-menu-open');
        });
    }

    function isDefaultCategory(defaultCats, catId) {
        const low = String(catId || '').toLowerCase();
        return (defaultCats || []).some(function (d) { return String(d).toLowerCase() === low; });
    }

    function openCardCategoryMenu(event, asset, allCats, handlers) {
        if (!event || !asset) return;
        event.preventDefault();
        event.stopPropagation();
        closePortalMenu();

        const menu = document.createElement('div');
        menu.className = 'vault-card-menu vault-portal-menu ag-cat-ctx-menu';
        menu.dataset.assetId = asset.id;

        const header = document.createElement('div');
        header.className = 'ag-cat-ctx-title';
        header.textContent = 'Move to Category';
        menu.appendChild(header);

        (allCats || []).forEach(function (cat) {
            const isAssigned = String(asset.category || '').toLowerCase() === String(cat).toLowerCase();
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'vault-menu-item ag-cat-ctx-item' + (isAssigned ? ' is-checked' : '');
            btn.innerHTML = '<span class="ag-ctx-check">' + (isAssigned ? '\u2713' : '') + '</span><span>' + escapeHtml(cat) + '</span>';
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                closePortalMenu();
                if (typeof handlers.onAssignAssetCategory === 'function') {
                    handlers.onAssignAssetCategory(asset, cat);
                }
            });
            menu.appendChild(btn);
        });

        if (typeof handlers.onCreateCategoryForAsset === 'function') {
            const addNewBtn = document.createElement('button');
            addNewBtn.type = 'button';
            addNewBtn.className = 'vault-menu-item ag-cat-ctx-add';
            addNewBtn.textContent = '+ New Category...';
            addNewBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                closePortalMenu();
                handlers.onCreateCategoryForAsset(asset);
            });
            menu.appendChild(addNewBtn);
        }

        menu.style.visibility = 'hidden';
        document.body.appendChild(menu);
        activePortalMenu = menu;

        const w = menu.offsetWidth || 148;
        const h = menu.offsetHeight || 160;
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

    function openPortalMenu(card, menuBtn, asset, handlers) {
        const wasSame = activePortalMenu && activePortalMenu.dataset.assetId === asset.id;
        closePortalMenu();
        if (wasSame) return;

        const menu = document.createElement('div');
        menu.className = 'vault-card-menu vault-portal-menu';
        menu.dataset.assetId = asset.id;
        menu.innerHTML =
            '<button type="button" class="vault-menu-item" data-action="import">Import</button>' +
            '<button type="button" class="vault-menu-item" data-action="edit">Edit</button>' +
            '<button type="button" class="vault-menu-item" data-action="reveal">Reveal Folder</button>' +
            '<button type="button" class="vault-menu-item danger" data-action="delete">Delete</button>';

        menu.querySelectorAll('.vault-menu-item').forEach(function (itemBtn) {
            itemBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                closePortalMenu();
                const act = itemBtn.dataset.action;
                if (act === 'import') handlers.onImportAsset(asset);
                else if (act === 'edit') handlers.onEditAsset(asset);
                else if (act === 'reveal') handlers.onRevealAsset(asset);
                else if (act === 'delete') handlers.onDeleteAsset(asset);
            });
        });

        menu.style.visibility = 'hidden';
        document.body.appendChild(menu);
        activePortalMenu = menu;
        card.classList.add('is-menu-open');

        const btnRect = menuBtn.getBoundingClientRect();
        const menuW = menu.offsetWidth || 116;
        const menuH = menu.offsetHeight || 112;
        const vw = window.innerWidth || document.documentElement.clientWidth || 360;
        const vh = window.innerHeight || document.documentElement.clientHeight || 700;

        let left = Math.round(btnRect.right - menuW);
        left = Math.max(8, Math.min(vw - menuW - 8, left));

        let top = Math.round(btnRect.bottom + 4);
        if (top + menuH > vh - 12 && btnRect.top - menuH - 4 >= 8) {
            top = Math.round(btnRect.top - menuH - 4);
        } else {
            top = Math.max(8, Math.min(vh - menuH - 8, top));
        }

        menu.style.left = left + 'px';
        menu.style.top = top + 'px';
        menu.style.visibility = 'visible';
    }

    function ensureShell(container, handlers) {
        if (container.dataset.vaultMounted === '1') return;
        container.dataset.vaultMounted = '1';

        container.innerHTML =
            '<div class="vault-shell">' +
                '<div class="ag-filter-bar vault-filter-bar">' +
                    '<div class="ag-search-bar-row vault-search-bar-row">' +
                        '<div class="ag-search-wrap">' +
                            '<svg class="ag-search-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>' +
                            '<input id="vault-search-input" class="ag-search-input" type="text" placeholder="Search assets, tags..." autocomplete="off" />' +
                            '<div class="ag-search-meta">' +
                                '<span id="vault-count-badge" class="ag-search-count">0</span>' +
                                '<button type="button" id="vault-search-clear" class="ag-search-clear hidden" aria-label="Clear search">&times;</button>' +
                            '</div>' +
                        '</div>' +
                        '<button id="vault-btn-folder" class="vault-icon-btn btn-icon" type="button" title="Choose Vault Folder">' +
                            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>' +
                        '</button>' +
                        '<button id="vault-btn-refresh" class="vault-icon-btn btn-icon" type="button" title="Refresh Vault">' +
                            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>' +
                        '</button>' +
                    '</div>' +
                    '<div id="vault-category-pills" class="ag-category-chips vault-category-pills"></div>' +
                '</div>' +
                '<div id="vault-grid-wrap" class="vault-grid-wrap">' +
                    '<div id="vault-grid" class="vault-grid"></div>' +
                '</div>' +
                '<div class="vault-toggle-strip">' +
                    '<label class="vault-toggle-pill" title="Insert imported comp into active timeline at CTI">' +
                        '<input id="vault-toggle-cti" type="checkbox" />' +
                        '<span>At CTI</span>' +
                    '</label>' +
                    '<label class="vault-toggle-pill" title="Automatically run Consolidate Footage after import">' +
                        '<input id="vault-toggle-consolidate" type="checkbox" />' +
                        '<span>Consolidate</span>' +
                    '</label>' +
                    '<label class="vault-toggle-pill" title="Scale imported comp to fit active comp dimensions">' +
                        '<input id="vault-toggle-autofit" type="checkbox" />' +
                        '<span>Auto-Fit</span>' +
                    '</label>' +
                '</div>' +
                '<div id="vault-actions" class="vault-actions-dock">' +
                    '<button id="vault-btn-save" class="action-btn btn-primary vault-dock-btn" type="button">' +
                        '<span class="vault-save-label">+ Save Precomp</span>' +
                        '<kbd class="btn-apply-kbd vault-save-kbd">Alt+V</kbd>' +
                    '</button>' +
                    '<button id="vault-btn-import-selected" class="action-btn btn-secondary vault-dock-btn" type="button" disabled>Import</button>' +
                '</div>' +
            '</div>';

        const filterBar = container.querySelector('.vault-filter-bar');
        if (root.AG && typeof root.AG.attachCatLayoutToggle === 'function' && filterBar) {
            root.AG.attachCatLayoutToggle(filterBar);
        }

        document.getElementById('vault-btn-save').addEventListener('click', function () {
            handlers.onSaveClick();
        });
        document.getElementById('vault-btn-folder').addEventListener('click', function () {
            handlers.onPickFolder();
        });
        document.getElementById('vault-btn-refresh').addEventListener('click', function () {
            handlers.onRefresh();
        });

        const searchEl = document.getElementById('vault-search-input');
        const clearEl = document.getElementById('vault-search-clear');
        if (root.AG && typeof root.AG.bindFilterSearch === 'function') {
            root.AG.bindFilterSearch(searchEl, clearEl, function (val) {
                handlers.onSearchChange(val);
            });
        } else {
            searchEl.addEventListener('input', function (e) {
                if (clearEl) clearEl.classList.toggle('hidden', !e.target.value);
                handlers.onSearchChange(e.target.value);
            });
            if (clearEl) {
                clearEl.addEventListener('click', function () {
                    searchEl.value = '';
                    clearEl.classList.add('hidden');
                    handlers.onSearchChange('');
                    searchEl.focus();
                });
            }
        }

        document.getElementById('vault-toggle-cti').addEventListener('change', function (e) {
            handlers.onToggleCti(e.target.checked);
        });
        document.getElementById('vault-toggle-consolidate').addEventListener('change', function (e) {
            handlers.onToggleConsolidate(e.target.checked);
        });
        document.getElementById('vault-toggle-autofit').addEventListener('change', function (e) {
            handlers.onToggleAutoFit(e.target.checked);
        });
        document.getElementById('vault-btn-import-selected').addEventListener('click', function () {
            handlers.onImportSelected();
        });

        document.addEventListener('click', function (e) {
            if (!e.target.closest('.vault-card-menu-wrap') && !e.target.closest('.vault-portal-menu')) {
                closePortalMenu();
            }
        });
        const gridWrapEl = document.getElementById('vault-grid-wrap');
        if (gridWrapEl) {
            gridWrapEl.addEventListener('scroll', closePortalMenu, { passive: true });
        }
        window.addEventListener('resize', closePortalMenu, { passive: true });
    }

    function render(container, state, prefs, handlers) {
        if (!container) return;
        ensureShell(container, handlers);

        const folderBtn = document.getElementById('vault-btn-folder');
        if (folderBtn) folderBtn.title = 'Vault Folder: ' + (state.rootPath || '');

        const ctiToggle = document.getElementById('vault-toggle-cti');
        const consToggle = document.getElementById('vault-toggle-consolidate');
        const fitToggle = document.getElementById('vault-toggle-autofit');
        if (ctiToggle) ctiToggle.checked = prefs.insertAtCti !== false;
        if (consToggle) consToggle.checked = prefs.autoConsolidate !== false;
        if (fitToggle) fitToggle.checked = prefs.autoFit === true;

        const searchEl = document.getElementById('vault-search-input');
        const clearEl = document.getElementById('vault-search-clear');
        if (searchEl && searchEl.value !== (state.search || '')) {
            searchEl.value = state.search || '';
        }
        if (clearEl && searchEl) {
            clearEl.classList.toggle('hidden', !searchEl.value);
        }

        const pillsEl = document.getElementById('vault-category-pills');
        const allCats = collectCategories(state.assets, state.defaultCategories, prefs.customCategories, state.diskCategories);
        const isSidebar = typeof document !== 'undefined' && document.body && document.body.classList.contains('ag-sidebar-cats');
        if (pillsEl) {
            pillsEl.innerHTML = '';
            const fullList = [{ id: 'all', label: 'All' }, { id: 'fav', label: '\u2605 Fav' }].concat(
                allCats.map(function (c) { return { id: c, label: c }; })
            );
            const maxVisible = 8;
            const hasOverflow = !isSidebar && fullList.length > maxVisible;
            const visibleList = (hasOverflow && !showAllCategories) ? fullList.slice(0, maxVisible) : fullList;

            visibleList.forEach(function (p) {
                const isCustomCat = p.id !== 'all' && p.id !== 'fav' && !isDefaultCategory(state.defaultCategories, p.id);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'cat-btn vault-cat-pill' + (p.id === 'fav' ? ' fav-tab' : '') + (isCustomCat ? ' ag-custom-cat-btn' : '') + (state.category === p.id ? ' active' : '');
                const labelSpan = document.createElement('span');
                labelSpan.className = 'cat-label';
                labelSpan.textContent = p.label;
                const countSpan = document.createElement('span');
                countSpan.className = 'cat-count';
                countSpan.textContent = String(countAssetsByCategory(state.assets, prefs.favorites, p.id));
                btn.appendChild(labelSpan);
                btn.appendChild(countSpan);
                if (isCustomCat && typeof handlers.onDeleteCategory === 'function') {
                    const delSpan = document.createElement('span');
                    delSpan.className = 'ag-custom-cat-del';
                    delSpan.title = 'Delete category';
                    delSpan.textContent = '\u00d7';
                    delSpan.addEventListener('click', function (e) {
                        e.stopPropagation();
                        handlers.onDeleteCategory(p.id);
                    });
                    btn.appendChild(delSpan);
                }
                btn.addEventListener('click', function () {
                    handlers.onCategoryChange(p.id);
                });
                pillsEl.appendChild(btn);
            });

            if (hasOverflow) {
                const moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.className = 'cat-btn vault-cat-pill vault-more-pill';
                moreBtn.textContent = showAllCategories ? 'Less' : ('+' + (fullList.length - maxVisible) + ' More');
                moreBtn.addEventListener('click', function () {
                    showAllCategories = !showAllCategories;
                    render(container, state, prefs, handlers);
                });
                pillsEl.appendChild(moreBtn);
            }

            if (typeof handlers.onCreateCategory === 'function') {
                const addBtn = document.createElement('button');
                addBtn.type = 'button';
                addBtn.id = 'vault-btn-add-category';
                addBtn.className = 'cat-btn vault-cat-pill vault-cat-add-btn';
                addBtn.title = 'Create new category';
                addBtn.innerHTML = '<span class="cat-label">+ New</span>';
                addBtn.addEventListener('click', function () {
                    handlers.onCreateCategory();
                });
                pillsEl.appendChild(addBtn);
            }
        }

        const filtered = filterAssets(state.assets, state, prefs.favorites);
        const countBadge = document.getElementById('vault-count-badge');
        if (countBadge) countBadge.textContent = String(filtered.length);

        const importSelectedBtn = document.getElementById('vault-btn-import-selected');
        const saveBtn = document.getElementById('vault-btn-save');
        const hasSelected = !!(state.selectedId && filtered.some(function (a) { return a.id === state.selectedId; }));
        if (importSelectedBtn) {
            importSelectedBtn.disabled = !hasSelected;
            importSelectedBtn.classList.toggle('btn-primary', hasSelected);
            importSelectedBtn.classList.toggle('btn-secondary', !hasSelected);
        }
        if (saveBtn) {
            saveBtn.classList.toggle('btn-primary', !hasSelected);
            saveBtn.classList.toggle('btn-secondary', hasSelected);
        }

        const gridEl = document.getElementById('vault-grid');
        if (!gridEl) return;
        closePortalMenu();
        gridEl.innerHTML = '';

        const isCustomActive = state.category !== 'all' && state.category !== 'fav' && !isDefaultCategory(state.defaultCategories, state.category);
        if (isCustomActive) {
            const bar = document.createElement('div');
            bar.className = 'ag-custom-banner';

            const left = document.createElement('span');
            left.className = 'ag-custom-banner-title';
            left.textContent = state.category + ' (' + countAssetsByCategory(state.assets, prefs.favorites, state.category) + ')';

            const actions = document.createElement('div');
            actions.className = 'ag-custom-banner-actions';

            const pickBtn = document.createElement('button');
            pickBtn.type = 'button';
            pickBtn.className = 'btn-secondary ag-custom-banner-btn';
            pickBtn.textContent = '+ Add Items';
            pickBtn.addEventListener('click', function () {
                if (typeof handlers.onAddItemsToCategory === 'function') {
                    handlers.onAddItemsToCategory(state.category);
                }
            });

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn-danger ag-custom-banner-btn';
            delBtn.textContent = 'Delete';
            delBtn.addEventListener('click', function () {
                if (typeof handlers.onDeleteCategory === 'function') {
                    handlers.onDeleteCategory(state.category);
                }
            });

            actions.appendChild(pickBtn);
            actions.appendChild(delBtn);
            bar.appendChild(left);
            bar.appendChild(actions);
            gridEl.appendChild(bar);
        }

        if (!filtered.length) {
            const i18n = root.AG && root.AG.i18n ? root.AG.i18n : null;
            const createEmpty = root.AG && typeof root.AG.createEmptyState === 'function' ? root.AG.createEmptyState : null;
            let emptyIcon = 'search';
            let emptyTitle = '';
            let emptyDesc = '';
            let emptyActions = [];

            if (isCustomActive) {
                emptyIcon = 'folder';
                emptyTitle = 'Empty category';
                emptyDesc = 'Click + Add Items above or right-click any precomp to add it here.';
            } else if (state.category === 'fav') {
                emptyIcon = 'star';
                emptyTitle = 'No favorites yet';
                emptyDesc = 'Click \u2605 on any precomp to save it here.';
            } else if (state.category !== 'all' && !state.search) {
                emptyIcon = 'folder';
                emptyTitle = 'No precomps in ' + state.category;
                emptyDesc = 'Right-click any precomp to move it here or save a new precomp.';
                emptyActions = [{
                    id: 'vault-empty-cta',
                    label: i18n ? i18n.t('vault.savePrecomp') : 'Save Precomp',
                    variant: 'primary',
                    onClick: handlers.onSaveClick
                }];
            } else if (state.search || state.category !== 'all') {
                emptyIcon = 'search';
                emptyTitle = i18n ? i18n.t('vault.emptyFilterTitle') : 'No assets found';
                emptyDesc = i18n ? i18n.t('vault.emptyFilterDesc') : 'Try another search term or clear active filters.';
                emptyActions = [{
                    id: 'vault-empty-cta',
                    label: i18n ? i18n.t('vault.resetFilters') : 'Reset Filters',
                    variant: 'secondary',
                    onClick: handlers.onClearFilters
                }];
            } else {
                emptyIcon = 'layers';
                emptyTitle = i18n ? i18n.t('vault.emptyTitle') : 'Your Vault is empty';
                emptyDesc = i18n ? i18n.t('vault.emptyDesc') : 'Select any precomp and click Save Precomp (Alt+V) to build your reusable library.';
                emptyActions = [{
                    id: 'vault-empty-cta',
                    label: i18n ? i18n.t('vault.savePrecomp') : 'Save Precomp',
                    variant: 'primary',
                    onClick: handlers.onSaveClick
                }];
            }

            if (createEmpty) {
                gridEl.appendChild(createEmpty({
                    icon: emptyIcon,
                    title: emptyTitle,
                    description: emptyDesc,
                    actions: emptyActions
                }));
            } else {
                const emptyDiv = document.createElement('div');
                emptyDiv.className = 'ag-empty-state vault-empty-state';
                emptyDiv.innerHTML =
                    '<div class="ag-empty-title vault-empty-title">' + escapeHtml(emptyTitle) + '</div>' +
                    '<div class="ag-empty-desc vault-empty-desc">' + escapeHtml(emptyDesc) + '</div>';
                gridEl.appendChild(emptyDiv);
            }
            if (i18n && typeof i18n.applyLanguage === 'function') i18n.applyLanguage();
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
                : '<div class="vault-thumb-fallback"><span>' + escapeHtml(asset.category) + '</span></div>';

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
                        fb.innerHTML = '<span>' + escapeHtml(asset.category) + '</span>';
                        wrap.insertBefore(fb, wrap.firstChild);
                    }
                });
            }

            card.querySelector('.vault-fav-btn').addEventListener('click', function (e) {
                e.stopPropagation();
                handlers.onToggleFavorite(asset);
            });

            const menuBtn = card.querySelector('.vault-card-menu-btn');
            menuBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                openPortalMenu(card, menuBtn, asset, handlers);
            });

            card.addEventListener('click', function () {
                handlers.onSelectAsset(asset);
            });

            card.addEventListener('dblclick', function (e) {
                if (e.target.closest('.vault-fav-btn') || e.target.closest('.vault-card-menu-wrap')) return;
                handlers.onImportAsset(asset);
            });

            card.addEventListener('contextmenu', function (e) {
                openCardCategoryMenu(e, asset, allCats, handlers);
            });

            gridEl.appendChild(card);
        });

        const gridWrap = document.getElementById('vault-grid-wrap');
        if (root.AG && typeof root.AG.observeGridCards === 'function' && gridWrap) {
            root.AG.observeGridCards(gridWrap, '.vault-card');
        }
        if (root.AG && root.AG.i18n && typeof root.AG.i18n.applyLanguage === 'function') {
            root.AG.i18n.applyLanguage();
        }
    }

    root.ArkaGraphVaultRender = {
        render: render,
        collectCategories: collectCategories
    };
})(typeof window !== 'undefined' ? window : globalThis);
