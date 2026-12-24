(function (root) {
    'use strict';

    const AG = root.AG;
    const MAX_HISTORY = 50;
    const undoStack = [];
    const redoStack = [];
    let isUndoingRedoing = false;

    function clone(val) {
        return JSON.parse(JSON.stringify(val));
    }

    function getUndoMode() {
        return (AG.currentSettings && AG.currentSettings.features && AG.currentSettings.features.undoMode) || 'step';
    }

    function createSnapshot(label, type) {
        return {
            label: label || 'Edit',
            type: type || 'curve', // 'curve' (granular adjustments) or 'baseline' (preset/reset/engine/initial)
            engine: AG.state.engine,
            params: clone(AG.state.params),
            bakeSteps: AG.state.bakeSteps,
            posterizeFps: AG.state.posterizeFps || 0,
            loop: clone(AG.state.loop),
            scaleY: AG.scaleY || 1.0,
            manualZoom: !!AG.state.manualZoom
        };
    }

    function isDifferent(s1, s2) {
        if (!s1 || !s2) return true;
        if (s1.engine !== s2.engine) return true;
        if (s1.bakeSteps !== s2.bakeSteps) return true;
        if (s1.posterizeFps !== s2.posterizeFps) return true;
        if (s1.loop.enabled !== s2.loop.enabled ||
            s1.loop.infinite !== s2.loop.infinite ||
            s1.loop.inCount !== s2.loop.inCount ||
            s1.loop.outCount !== s2.loop.outCount) return true;
        
        // Deep compare params for active engine
        const p1 = s1.params[s1.engine];
        const p2 = s2.params[s2.engine];
        return JSON.stringify(p1) !== JSON.stringify(p2);
    }

    function push(label, type) {
        if (isUndoingRedoing) return;
        const current = createSnapshot(label, type);
        const top = undoStack[undoStack.length - 1];
        if (top && !isDifferent(top, current)) {
            return; // No real change, skip duplicate
        }

        undoStack.push(current);
        if (undoStack.length > MAX_HISTORY) {
            undoStack.shift();
        }
        // Clear redo stack on any new user action
        redoStack.length = 0;
        updateButtons();
    }

    function updateButtons() {
        if (!AG.dom) return;
        if (AG.dom.undoButton) {
            AG.dom.undoButton.style.opacity = (undoStack.length > 1) ? '1' : '0.35';
            AG.dom.undoButton.style.pointerEvents = (undoStack.length > 1) ? 'auto' : 'none';
        }
        if (AG.dom.redoButton) {
            AG.dom.redoButton.style.opacity = (redoStack.length > 0) ? '1' : '0.35';
            AG.dom.redoButton.style.pointerEvents = (redoStack.length > 0) ? 'auto' : 'none';
        }
    }

    function restore(snapshot) {
        if (!snapshot) return;
        isUndoingRedoing = true;

        try {
            AG.state.engine = snapshot.engine;
            AG.state.params = clone(snapshot.params);
            AG.state.bakeSteps = snapshot.bakeSteps;
            AG.state.posterizeFps = snapshot.posterizeFps || 0;
            AG.state.loop = clone(snapshot.loop);
            AG.scaleY = snapshot.scaleY || 1.0;
            AG.state.manualZoom = !!snapshot.manualZoom;

            // Sync UI components
            if (typeof AG.setEngine === 'function') {
                AG.setEngine(snapshot.engine);
            }
            AG.scaleY = snapshot.scaleY || 1.0;
            AG.state.manualZoom = !!snapshot.manualZoom;
            if (typeof AG.setSliderValue === 'function') {
                AG.setSliderValue('bake-steps', snapshot.bakeSteps);
                AG.setSliderValue('posterize-fps', AG.state.posterizeFps);
            }
            if (typeof AG.syncLoopInputs === 'function') {
                AG.syncLoopInputs();
            }
            if (typeof AG.refreshApplyButton === 'function') {
                AG.refreshApplyButton();
            }
            if (typeof AG.syncCurrentInputs === 'function') {
                AG.syncCurrentInputs();
            }
            if (typeof AG.notifyPresetDirty === 'function') {
                AG.notifyPresetDirty();
            }
            if (typeof AG.draw === 'function') {
                AG.draw();
            }
        } finally {
            isUndoingRedoing = false;
        }
    }

    function ensureBaseline(snapshot) {
        if (isUndoingRedoing || !snapshot) return;
        const top = undoStack[undoStack.length - 1];
        if (!top) {
            undoStack.push(snapshot);
            return;
        }
        // If top already matches snapshot, ensure it is flagged as baseline
        if (!isDifferent(top, snapshot)) {
            top.type = 'baseline';
            return;
        }
        // Otherwise push as a baseline checkpoint
        snapshot.type = 'baseline';
        undoStack.push(snapshot);
        if (undoStack.length > MAX_HISTORY) {
            undoStack.shift();
        }
        redoStack.length = 0;
        updateButtons();
    }

    function undo() {
        if (undoStack.length <= 1) {
            if (typeof AG.setStatus === 'function') {
                AG.setStatus('NOTHING TO UNDO', 'warn');
            }
            updateButtons();
            return false;
        }

        const mode = getUndoMode();
        // Full curve mode:
        if (mode === 'full') {
            // Case 1: Top is a granular curve edit -> undo all consecutive curve edits in this session back to preceding graph
            if (undoStack[undoStack.length - 1].type === 'curve') {
                const batch = [];
                while (undoStack.length > 1 && undoStack[undoStack.length - 1].type === 'curve') {
                    batch.unshift(undoStack.pop());
                }
                redoStack.push({ isBatch: true, items: batch, label: 'Full Curve' });
                const targetState = undoStack[undoStack.length - 1];
                restore(targetState);
                updateButtons();
                if (typeof AG.setStatus === 'function') {
                    AG.setStatus('UNDO: Full Curve ✓', 'ok');
                }
                return true;
            }

            // Case 2: Top is already a graph baseline -> pop it to restore preceding graph
            const currentGraph = undoStack.pop();
            redoStack.push(currentGraph);
            const prevGraph = undoStack[undoStack.length - 1];
            restore(prevGraph);
            updateButtons();
            if (typeof AG.setStatus === 'function') {
                AG.setStatus('UNDO: ' + (currentGraph.label || 'Graph') + ' ✓', 'ok');
            }
            return true;
        }

        // Standard 'step' mode: undo 1 step at a time
        const currentState = undoStack.pop();
        redoStack.push(currentState);

        const previousState = undoStack[undoStack.length - 1];
        restore(previousState);
        updateButtons();

        if (typeof AG.setStatus === 'function') {
            AG.setStatus('UNDO: ' + (currentState.label || 'Action') + ' ✓', 'ok');
        }
        return true;
    }

    function redo() {
        if (redoStack.length === 0) {
            if (typeof AG.setStatus === 'function') {
                AG.setStatus('NOTHING TO REDO', 'warn');
            }
            updateButtons();
            return false;
        }

        const top = redoStack.pop();
        if (top && top.isBatch) {
            top.items.forEach(function (item) {
                undoStack.push(item);
            });
            const targetState = undoStack[undoStack.length - 1];
            restore(targetState);
            updateButtons();
            if (typeof AG.setStatus === 'function') {
                AG.setStatus('REDO: Full Curve ✓', 'ok');
            }
            return true;
        }

        undoStack.push(top);
        restore(top);
        updateButtons();

        if (typeof AG.setStatus === 'function') {
            AG.setStatus('REDO: ' + (top.label || 'Action') + ' ✓', 'ok');
        }
        return true;
    }

    function init() {
        undoStack.length = 0;
        redoStack.length = 0;
        undoStack.push(createSnapshot('Initial', 'baseline'));
        updateButtons();
    }

    const historyApi = {
        init: init,
        push: push,
        createSnapshot: createSnapshot,
        ensureBaseline: ensureBaseline,
        undo: undo,
        redo: redo,
        canUndo: function () { return undoStack.length > 1; },
        canRedo: function () { return redoStack.length > 0; },
        isUndoingRedoing: function () { return isUndoingRedoing; },
        getUndoMode: getUndoMode
    };

    root.ArkaGraphHistory = historyApi;
    AG.history = historyApi;
    AG.initHistory = init;
})(window);
