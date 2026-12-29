(function () {
    'use strict';
    const AG = window.AG;

    function bindCanvasEvents() {
        let pendingAnchor = null;
        let clickAnchor = null;
        document.getElementById('btn-speed-fit').addEventListener('click', AG.fitSpeedGraph);
        document.getElementById('btn-speed-zoom-in').addEventListener('click', function () { AG.zoomSpeedGraph(1.25); });
        document.getElementById('btn-speed-zoom-out').addEventListener('click', function () { AG.zoomSpeedGraph(1 / 1.25); });
        AG.dom.canvas.addEventListener('wheel', function (event) {
            if (!event.ctrlKey && !event.altKey) {
                // Allow natural container scrolling when modifier keys are not held
                return;
            }
            event.preventDefault();
            AG.state.manualZoom = true;
            const previousScale = AG.scaleY;
            AG.scaleY = event.deltaY < 0 ? AG.scaleY * 1.1 : AG.scaleY / 1.1;
            AG.scaleY = Math.max(0.000001, Math.min(10, AG.scaleY));
            AG.zoomReferenceViewport(AG.scaleY / previousScale);
            AG.draw();
            if (typeof AG.setStatus === 'function') {
                AG.setStatus('Zoom: ' + Math.round(AG.scaleY * 100) + '%', '');
            }
        }, { passive: false });

        AG.dom.canvas.addEventListener('dblclick', function () {
            clearTimeout(pendingAnchor);
            pendingAnchor = null;
            if (clickAnchor && AG.state.params.custom.anchors === clickAnchor.anchors) {
                const index = clickAnchor.anchors.indexOf(clickAnchor.anchor);
                if (index !== -1) clickAnchor.anchors.splice(index, 1);
                AG.dom.customAnchorCount.textContent = String(clickAnchor.anchors.length);
                AG.notifyPresetDirty();
            }
            clickAnchor = null;
            AG.state.manualZoom = false;
            AG.scaleY = 1.0;
            AG.resetReferenceViewport();
            AG.renderGraph();
            if (typeof AG.setStatus === 'function') {
                const fitMsg = AG.getCanvasViewport().mode === 'speed' ? 'Fit Speed Graph' : (AG.scaleY < 0.98 ? 'Fit Overshoot' : 'Zoom: 100%');
                AG.setStatus(fitMsg, '');
            }
        });

        let hasDragged = false;
        let preDragSnapshot = null;
        let lastDragEndTime = 0;

        AG.dom.canvas.addEventListener('mousedown', function (event) {
            if (event.button !== 0 || event.detail > 1) return;
            clickAnchor = null;
            const pointer = AG.getCanvasPointer(event);
            const hit = AG.hitTest(pointer.x, pointer.y);
            const hint = document.getElementById('canvas-zoom-hint');
            if (hint) hint.classList.add('is-dragging');
            if (hit) {
                AG.state.dragging = hit;
                hasDragged = false;
                if (typeof AG.captureReferenceCurve === 'function') {
                    AG.captureReferenceCurve();
                }
                if (AG.history && typeof AG.history.createSnapshot === 'function') {
                    preDragSnapshot = AG.history.createSnapshot('Previous Graph', 'baseline');
                }
                if (hit.type === 'bezier' && AG.state.params.bezier.mode === 'speed') {
                    const speeds = AG.getBezierSpeeds(AG.state.params.bezier);
                    AG.state.dragStartV = hit.index === 0 ? speeds.s1 : speeds.s2;
                } else if (hit.type === 'custom' && AG.state.params.custom.anchors[hit.index]) {
                    const a = AG.state.params.custom.anchors[hit.index];
                    AG.state.dragStartAnchor = { t: a.t, v: a.v };
                } else if (hit.type === 'elastic-node') {
                    AG.state.dragStartAnchor = { t: AG.state.params.elastic.frequency / 10, v: AG.state.params.elastic.amplitude / 3 };
                } else if (hit.type === 'bounce-node') {
                    AG.state.dragStartAnchor = { t: AG.state.params.bounce.bounces / 8, v: AG.state.params.bounce.restitution };
                } else if (hit.type === 'wave-node') {
                    AG.state.dragStartAnchor = { t: AG.state.params.wave.frequency / 20, v: AG.state.params.wave.amplitude / 3 };
                }
                return;
            }
            if (AG.state.engine === 'custom' && event.button === 0) {
                clearTimeout(pendingAnchor);
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                const anchors = AG.state.params.custom.anchors;
                const before = anchors.slice();
                AG.addCustomAnchor(pointer);
                clickAnchor = { anchors: anchors, anchor: anchors.find(function (a) { return before.indexOf(a) === -1; }) };
                // Insert immediately; defer only the undo entry so double-click
                // can cancel its first click without a stray Add Node snapshot.
                pendingAnchor = setTimeout(function () {
                    pendingAnchor = null;
                    if (AG.history) AG.history.push('Add Node', 'curve');
                }, 500);
            }
        });

        AG.dom.canvas.addEventListener('contextmenu', function (event) {
            clearTimeout(pendingAnchor);
            event.preventDefault();
            if (AG.state.engine === 'custom') {
                if (typeof AG.captureReferenceCurve === 'function') {
                    AG.captureReferenceCurve();
                }
                AG.removeCustomAnchor(AG.getCanvasPointer(event));
                if (AG.history) AG.history.push('Remove Node', 'curve');
            }
        });

        document.addEventListener('mousemove', function (event) {
            if (AG.state.activeView !== 'graph' || document.hidden) return;
            const pointer = AG.getCanvasPointer(event);
            if (!AG.state.dragging) {
                const r = pointer.rect;
                if (event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom) {
                    const n = AG.fromCanvas(pointer.x, pointer.y);
                    AG.dom.canvasCoords.textContent = n.t.toFixed(2) + ' \u00b7 ' + n.v.toFixed(2);
                }
                return;
            }
            hasDragged = true;
            const dragNorm = AG.fromCanvas(pointer.x, pointer.y);
            if (AG.dom && AG.dom.canvasCoords && Number.isFinite(dragNorm.t) && Number.isFinite(dragNorm.v)) {
                const vStr = Math.abs(dragNorm.v) >= 100 ? dragNorm.v.toFixed(1) : dragNorm.v.toFixed(2);
                AG.dom.canvasCoords.textContent = dragNorm.t.toFixed(2) + ' \u00b7 ' + vStr;
            }
            AG.updateDraggedState(dragNorm, event);
            AG.notifyPresetDirty();
            AG.draw();
        });

        document.addEventListener('mouseup', function () {
            const hint = document.getElementById('canvas-zoom-hint');
            if (hint) hint.classList.remove('is-dragging');
            if (!AG.state.dragging) return;
            if (hasDragged && AG.history) {
                const now = Date.now();
                if (preDragSnapshot && (now - lastDragEndTime > 1500)) {
                    if (typeof AG.history.ensureBaseline === 'function') {
                        AG.history.ensureBaseline(preDragSnapshot);
                    }
                }
                lastDragEndTime = now;
                AG.history.push('Adjust Curve', 'curve');
            }
            preDragSnapshot = null;
            hasDragged = false;
            AG.state.dragging = null;
            AG.state.dragStartAnchor = null;
            AG.state.dragStartV = undefined;
            AG.state.guidelineY = undefined;
            AG.draw();
        });
        window.addEventListener('unload', function () { clearTimeout(pendingAnchor); });
    }

    AG.bindCanvasEvents = bindCanvasEvents;
})();
