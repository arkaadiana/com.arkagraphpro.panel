(function () {
    'use strict';
    const AG = window.AG;

    function updateDraggedState(normalized, event) {
        const params = AG.state.params;
        const dragging = AG.state.dragging;
        const isShift = !!(event && event.shiftKey);

        if (dragging.type === 'bezier') {
            let nextX = Math.max(0.001, Math.min(0.999, normalized.t));
            let nextV = normalized.v;

            if (params.bezier.mode === 'speed') {
                nextX = AG.speedHandleParameter(dragging.index, normalized.t);
                if (isShift) {
                    // With Shift: snap speed to zero or lock timing to boundaries
                    if (Math.abs(nextV) < 0.25 / AG.scaleY) {
                        nextV = 0;
                    } else if (AG.state.dragStartV !== undefined && Math.abs(nextV - AG.state.dragStartV) < 0.2 / AG.scaleY) {
                        nextV = AG.state.dragStartV;
                    }
                } else {
                    if (AG.state.dragStartV !== undefined && Math.abs(nextV - AG.state.dragStartV) < 0.15 / AG.scaleY) nextV = AG.state.dragStartV;
                    if (Math.abs(nextV) < 0.05 / AG.scaleY) nextV = 0;
                }
                AG.state.guidelineY = Math.max(-6, Math.min(12, nextV));
                const safeV = AG.state.guidelineY;
                const nextSpeed = safeV * 3.5;
                if (dragging.index === 0) { params.bezier.x1 = nextX; params.bezier.y1 = nextSpeed * nextX; }
                else { params.bezier.x2 = nextX; params.bezier.y2 = 1 - nextSpeed * (1 - nextX); }
            } else if (dragging.index === 0) {
                // P1 Handle relative to origin (0, 0)
                if (isShift) {
                    const dx = nextX;
                    const dy = nextV;
                    const deg = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI;
                    if (deg < 22.5) {
                        // Perfectly flat horizontal tangent (0.00)
                        nextV = 0.0;
                    } else if (deg > 67.5) {
                        // Perfectly vertical tangent (0.00)
                        nextX = 0.001;
                    } else {
                        // 45 degree diagonal
                        nextV = (dy >= 0 ? 1 : -1) * nextX;
                    }
                }
                params.bezier.x1 = nextX;
                params.bezier.y1 = nextV;
            } else {
                // P2 Handle relative to end (1, 1)
                if (isShift) {
                    const dx = nextX - 1.0;
                    const dy = nextV - 1.0;
                    const deg = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI;
                    if (deg < 22.5) {
                        // Perfectly flat horizontal tangent (1.00)
                        nextV = 1.0;
                    } else if (deg > 67.5) {
                        // Perfectly vertical tangent (1.00)
                        nextX = 0.999;
                    } else {
                        // 45 degree diagonal
                        nextV = 1.0 + (dy >= 0 ? 1 : -1) * Math.abs(dx);
                    }
                }
                params.bezier.x2 = nextX;
                params.bezier.y2 = nextV;
            }
            AG.inputSyncMap.bezier();
            return;
        }
        if (dragging.type === 'custom') {
            const anchor = params.custom.anchors[dragging.index];
            let targetT = normalized.t;
            let targetV = normalized.v;

            if (isShift && AG.state.dragStartAnchor) {
                const dt = Math.abs(targetT - AG.state.dragStartAnchor.t);
                const dv = Math.abs(targetV - AG.state.dragStartAnchor.v);
                if (dt >= dv) {
                    targetV = AG.state.dragStartAnchor.v; // Lock horizontal
                } else {
                    targetT = AG.state.dragStartAnchor.t; // Lock vertical
                }
            }

            if (anchor.t !== 0 && anchor.t !== 1) anchor.t = Math.max(0.01, Math.min(0.99, targetT));
            anchor.v = anchor.t === 0 ? 0 : (anchor.t === 1 ? 1 : targetV);
            return;
        }
        if (dragging.type === 'elastic-node') {
            let targetT = normalized.t;
            let targetV = normalized.v;
            if (isShift && AG.state.dragStartAnchor) {
                const dt = Math.abs(targetT - AG.state.dragStartAnchor.t);
                const dv = Math.abs(targetV - AG.state.dragStartAnchor.v);
                if (dt >= dv) targetV = AG.state.dragStartAnchor.v;
                else targetT = AG.state.dragStartAnchor.t;
            }
            params.elastic.frequency = Math.max(1, Math.min(10, targetT * 10));
            params.elastic.amplitude = Math.max(1, Math.min(3, targetV * 3));
            AG.inputSyncMap.elastic(); return;
        }
        if (dragging.type === 'bounce-node') {
            let targetT = normalized.t;
            let targetV = normalized.v;
            if (isShift && AG.state.dragStartAnchor) {
                const dt = Math.abs(targetT - AG.state.dragStartAnchor.t);
                const dv = Math.abs(targetV - AG.state.dragStartAnchor.v);
                if (dt >= dv) targetV = AG.state.dragStartAnchor.v;
                else targetT = AG.state.dragStartAnchor.t;
            }
            params.bounce.bounces = Math.max(1, Math.min(8, Math.round(targetT * 8)));
            params.bounce.restitution = Math.max(0.1, Math.min(0.95, targetV));
            AG.inputSyncMap.bounce(); return;
        }
        if (dragging.type === 'wave-node') {
            let targetT = normalized.t;
            let targetV = normalized.v;
            if (isShift && AG.state.dragStartAnchor) {
                const dt = Math.abs(targetT - AG.state.dragStartAnchor.t);
                const dv = Math.abs(targetV - AG.state.dragStartAnchor.v);
                if (dt >= dv) targetV = AG.state.dragStartAnchor.v;
                else targetT = AG.state.dragStartAnchor.t;
            }
            params.wave.frequency = Math.max(0.5, Math.min(20, targetT * 20));
            params.wave.amplitude = Math.max(0.1, Math.min(3, targetV * 3));
            AG.inputSyncMap.wave(); return;
        }
        if (dragging.type === 'steps-node') {
            params.steps.count = Math.max(1, Math.min(32, Math.round(normalized.t * 31 + 1)));
            AG.inputSyncMap.steps();
        }
    }

    AG.updateDraggedState = updateDraggedState;
})();
