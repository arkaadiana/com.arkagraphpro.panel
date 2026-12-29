(function () {
    'use strict';
    const AG = window.AG;
    let pendingDraw = null;
    const referenceViews = new WeakMap();

    function getBezierSpeeds(params) {
        const bezier = window.ArkaGraphEngine.Bezier;
        return { s1: bezier.tangentSpeed(0, params) / 3.5, s2: bezier.tangentSpeed(1, params) / 3.5 };
    }

    function drawNode(point, radius, fill) {
        const ctx = AG.ctx;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 4 * AG.dpr();
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius * AG.dpr(), 0, 7);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = AG.cssVar('--bg0', '#090909');
        ctx.lineWidth = 1.5 * AG.dpr();
        ctx.stroke();
        ctx.restore();
    }

    function drawGrid(padding, width, height) {
        const ctx = AG.ctx;
        const isSpeed = AG.state.engine === 'bezier' && AG.state.params.bezier.mode === 'speed';
        const hasBackground = AG.hasGraphBackground && AG.hasGraphBackground();
        ctx.strokeStyle = hasBackground ? 'rgba(255, 255, 255, 0.16)' : AG.cssVar('--grid-line', '#1e1e1e');
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const x = padding + i * (width - padding * 2) / 4;
            const y = padding + i * (height - padding * 2) / 4;
            ctx.beginPath(); ctx.moveTo(x, padding); ctx.lineTo(x, height - padding); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(padding, y); ctx.lineTo(width - padding, y); ctx.stroke();
        }
        if (!isSpeed) {
            ctx.strokeStyle = hasBackground ? 'rgba(255, 255, 255, 0.12)' : AG.cssVar('--grid-diagonal', '#222222');
            ctx.setLineDash([4 * AG.dpr(), 4 * AG.dpr()]);
            ctx.beginPath();
            ctx.moveTo(AG.toCanvas(0, 0).x, AG.toCanvas(0, 0).y);
            ctx.lineTo(AG.toCanvas(1, 1).x, AG.toCanvas(1, 1).y);
            ctx.stroke();
            ctx.setLineDash([]);
        }
        ctx.strokeStyle = hasBackground ? 'rgba(255, 255, 255, 0.22)' : AG.cssVar('--grid-border', '#252525');
        ctx.strokeRect(padding - 0.5, padding - 0.5, width - padding * 2 + 1, height - padding * 2 + 1);
        if (isSpeed) {
            const zp = AG.toCanvas(0, 0);
            ctx.strokeStyle = AG.cssVar('--ghost-line', 'rgba(255,255,255,0.22)');
            ctx.lineWidth = 2 * AG.dpr();
            ctx.beginPath(); ctx.moveTo(padding, zp.y); ctx.lineTo(width - padding, zp.y); ctx.stroke();
        } else if (AG.scaleY < 0.98) {
            const p0 = AG.toCanvas(0, 0);
            const p1 = AG.toCanvas(0, 1);
            ctx.save();
            ctx.setLineDash([3 * AG.dpr(), 3 * AG.dpr()]);
            ctx.lineWidth = 1 * AG.dpr();
            // 1.0 ceiling line
            ctx.strokeStyle = hasBackground ? 'rgba(0, 196, 167, 0.7)' : AG.cssVar('--accent', '#00c4a7');
            ctx.beginPath(); ctx.moveTo(padding, p1.y); ctx.lineTo(width - padding, p1.y); ctx.stroke();
            // 0.0 baseline
            ctx.strokeStyle = hasBackground ? 'rgba(255, 255, 255, 0.35)' : AG.cssVar('--text2', '#555555');
            ctx.beginPath(); ctx.moveTo(padding, p0.y); ctx.lineTo(width - padding, p0.y); ctx.stroke();
            // Labels
            ctx.fillStyle = AG.cssVar('--accent', '#00c4a7');
            ctx.font = 'bold ' + Math.round(7 * AG.dpr()) + 'px "JetBrains Mono", monospace';
            ctx.fillText('1.0 (100%)', padding + 4 * AG.dpr(), p1.y - 3 * AG.dpr());
            ctx.fillStyle = AG.cssVar('--text1', '#a0a0a0');
            ctx.fillText('0.0 (0%)', padding + 4 * AG.dpr(), p0.y + 10 * AG.dpr());
            ctx.restore();
        }
    }

    function drawSamples(samples, padding, height, width) {
        if (!samples.length) return;
        const ctx = AG.ctx;
        const isSpeed = AG.state.engine === 'bezier' && AG.state.params.bezier.mode === 'speed';
        const stepped = !isSpeed && (AG.state.engine === 'steps' || Number(AG.state.posterizeFps) > 0);
        const points = samples.map(function (p) { return AG.toCanvas(p.t, p.v); });
        function trace() {
            ctx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) {
                if (stepped) ctx.lineTo(points[i].x, points[i - 1].y);
                ctx.lineTo(points[i].x, points[i].y);
            }
        }
        if (!isSpeed) {
            const maxV = Math.max.apply(null, samples.map(function (s) { return s.v; }));
            const minV = Math.min.apply(null, samples.map(function (s) { return s.v; }));
            if (maxV > 1 || minV < 0) {
                ctx.fillStyle = AG.cssVar('--graph-fill', 'rgba(0, 196, 167, 0.07)');
                ctx.fillRect(padding, 0, width - padding * 2, padding);
                if (minV < 0) ctx.fillRect(padding, height - padding, width - padding * 2, padding);
            }
        }
        ctx.beginPath();
        trace();
        if (isSpeed) {
            ctx.lineTo(AG.toCanvas(samples[samples.length - 1].t, 0).x, AG.toCanvas(samples[samples.length - 1].t, 0).y);
            ctx.lineTo(AG.toCanvas(samples[0].t, 0).x, AG.toCanvas(samples[0].t, 0).y);
        } else {
            ctx.lineTo(AG.toCanvas(samples[samples.length - 1].t, 0).x, height - padding);
            ctx.lineTo(AG.toCanvas(samples[0].t, 0).x, height - padding);
        }
        ctx.fillStyle = AG.cssVar('--graph-fill', 'rgba(0, 196, 167, 0.07)');
        ctx.fill();
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 4 * AG.dpr();
        ctx.beginPath();
        trace();
        ctx.strokeStyle = AG.cssVar('--graph-line', '#00c4a7');
        ctx.lineWidth = 2 * AG.dpr();
        ctx.stroke();
        ctx.restore();
    }

    function drawReferenceCurve(samples, viewport) {
        if (!samples || !samples.length) return;
        const ctx = AG.ctx;
        const isSpeed = viewport.mode === 'speed';
        const points = samples.map(function (sample) { return AG.toCanvas(sample.t, sample.v, viewport); });
        function trace() {
            ctx.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 4 * AG.dpr();
        ctx.beginPath();
        trace();
        ctx.strokeStyle = AG.cssVar('--ghost-line', 'rgba(255,255,255,0.4)');
        ctx.lineWidth = 1.8 * AG.dpr();
        ctx.setLineDash([6 * AG.dpr(), 4 * AG.dpr()]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        if (!isSpeed) {
            ctx.beginPath();
            trace();
            const lastZero = AG.toCanvas(samples[samples.length - 1].t, 0, viewport);
            const firstZero = AG.toCanvas(samples[0].t, 0, viewport);
            ctx.lineTo(lastZero.x, lastZero.y);
            ctx.lineTo(firstZero.x, firstZero.y);
            ctx.fillStyle = AG.cssVar('--ghost-fill', 'rgba(255,255,255,0.05)');
            ctx.fill();
        }
    }

    function drawBezierHandles() {
        const ctx = AG.ctx;
        const bezier = AG.state.params.bezier;
        const ratio = AG.dpr();
        if (bezier.mode === 'speed') {
            if (AG.state.guidelineY !== undefined) {
                const guideY = AG.toCanvas(0, AG.state.guidelineY).y;
                ctx.strokeStyle = AG.cssVar('--guide-line', 'rgba(245, 200, 66, 0.4)');
                ctx.lineWidth = 1;
                ctx.setLineDash([4 * ratio, 4 * ratio]);
                ctx.beginPath(); ctx.moveTo(0, guideY); ctx.lineTo(AG.dom.canvas.width, guideY); ctx.stroke();
                ctx.setLineDash([]);
            }
            const speeds = getBezierSpeeds(bezier);
            const base1 = AG.toCanvas(0, speeds.s1), handle1 = AG.toCanvas(AG.speedHandleTime(0, bezier), speeds.s1);
            const base2 = AG.toCanvas(1, speeds.s2), handle2 = AG.toCanvas(AG.speedHandleTime(1, bezier), speeds.s2);
            ctx.strokeStyle = AG.cssVar('--grid-border', '#252525');
            ctx.lineWidth = 1.5 * ratio;
            ctx.beginPath(); ctx.moveTo(base1.x, base1.y); ctx.lineTo(handle1.x, handle1.y); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(base2.x, base2.y); ctx.lineTo(handle2.x, handle2.y); ctx.stroke();
            drawNode(base1, 4, AG.cssVar('--node-muted', '#555555'));
            drawNode(base2, 4, AG.cssVar('--node-muted', '#555555'));
            drawNode(handle1, 5, AG.cssVar('--node-primary', '#f5c842'));
            drawNode(handle2, 5, AG.cssVar('--node-secondary', '#00c4a7'));
            return;
        }
        const p0 = AG.toCanvas(0, 0), p3 = AG.toCanvas(1, 1);
        const p1 = AG.toCanvas(bezier.x1, bezier.y1), p2 = AG.toCanvas(bezier.x2, bezier.y2);
        const hasBackground = AG.hasGraphBackground && AG.hasGraphBackground();
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 3 * ratio;
        ctx.strokeStyle = hasBackground ? 'rgba(255, 255, 255, 0.45)' : AG.cssVar('--grid-border', '#252525');
        ctx.lineWidth = 1.5 * ratio;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p3.x, p3.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        ctx.restore();
        drawNode(p1, 5, AG.cssVar('--node-primary', '#f5c842'));
        drawNode(p2, 5, AG.cssVar('--node-secondary', '#00c4a7'));
    }

    function drawCustomAnchors() {
        AG.state.params.custom.anchors.forEach(function (anchor) {
            drawNode(AG.toCanvas(anchor.t, anchor.v), 5, AG.cssVar('--node-secondary', '#00c4a7'));
        });
    }

    function drawEngineControlNode() {
        const state = AG.state;
        let point = null;
        if (state.engine === 'elastic') point = AG.toCanvas(state.params.elastic.frequency / 10, state.params.elastic.amplitude / 3);
        else if (state.engine === 'bounce') point = AG.toCanvas(state.params.bounce.bounces / 8, state.params.bounce.restitution);
        else if (state.engine === 'wave') point = AG.toCanvas(state.params.wave.frequency / 20, state.params.wave.amplitude / 3);
        else if (state.engine === 'steps') point = AG.toCanvas((state.params.steps.count - 1) / 31, 0.5);
        if (point) drawNode(point, 6, AG.cssVar('--node-primary', '#f5c842'));
    }

    function fitViewport(samples, engine, params, mode) {
        if (mode === 'speed') {
            const speeds = getBezierSpeeds(params);
            let min = Math.min(0, speeds.s1, speeds.s2);
            let max = Math.max(0, speeds.s1, speeds.s2);
            samples.forEach(function (p) { if (Number.isFinite(p.v)) { min = Math.min(min, p.v); max = Math.max(max, p.v); } });
            // Fit the visible speed range, including low peaks. A fixed minimum
            // of 1 made some valid curves occupy only the bottom of the plot.
            if (max - min < 0.000001) { min = 0; max = 1; }
            const margin = (max - min) * 0.06;
            const origin = min < 0 ? min - margin : 0;
            return { mode: mode, scaleY: 1 / (max + margin - origin), speedMinY: origin };
        }

        let maxV = 1.0;
        let minV = 0.0;
        if (engine === 'bezier') {
            maxV = Math.max(maxV, params.y1, params.y2);
            minV = Math.min(minV, params.y1, params.y2);
        } else if (engine === 'custom') {
            (params.anchors || []).forEach(function (a) {
                if (a.v > maxV) maxV = a.v;
                if (a.v < minV) minV = a.v;
            });
        }
        for (let i = 0; i < samples.length; i++) {
            if (samples[i].v > maxV) maxV = samples[i].v;
            if (samples[i].v < minV) minV = samples[i].v;
        }
        const maxDist = Math.max(Math.abs(maxV - 0.5), Math.abs(minV - 0.5));
        return { mode: 'value', scaleY: maxDist > 0.5 ? Math.max(0.0001, Math.min(1, 0.46 / maxDist)) : 1, speedMinY: 0 };
    }

    function getReferenceViewport(snapshot, samples) {
        snapshot = snapshot || AG.state.referenceCurve;
        if (!snapshot) return null;
        const mode = AG.getCanvasViewport().mode;
        if (mode === 'speed' && snapshot.engine !== 'bezier') return null;
        let views = referenceViews.get(snapshot);
        if (!views) { views = {}; referenceViews.set(snapshot, views); }
        if (!views[mode]) {
            const captured = snapshot.viewport;
            views[mode] = captured && captured.mode === mode && Number.isFinite(captured.scaleY) && captured.scaleY > 0 ?
                { mode: mode, scaleY: captured.scaleY, speedMinY: captured.speedMinY || 0 } :
                fitViewport(samples || AG.getSnapshotSamples(snapshot, 240), snapshot.engine, snapshot.params, mode);
        }
        return views[mode];
    }

    function zoomReferenceViewport(factor) {
        if (!AG.isGhostEnabled() || !AG.state.referenceCurve) return;
        const view = getReferenceViewport();
        if (!view) return;
        view.scaleY = Math.max(0.000001, Math.min(1000000, view.scaleY * factor));
    }

    function resetReferenceViewport() {
        const snapshot = AG.state.referenceCurve;
        if (!snapshot) return;
        if (!getReferenceViewport()) return;
        const mode = AG.getCanvasViewport().mode;
        referenceViews.get(snapshot)[mode] = fitViewport(AG.getSnapshotSamples(snapshot, 240), snapshot.engine, snapshot.params, mode);
    }

    function updateAutoFit(samples) {
        if (AG.state.manualZoom || AG.state.dragging) return;
        const mode = AG.getCanvasViewport().mode;
        const view = fitViewport(samples, AG.state.engine, AG.state.params[AG.state.engine], mode);
        AG.scaleY = view.scaleY;
        AG.speedMinY = view.speedMinY;
    }

    function getFittedSpeedViewport(params) {
        return fitViewport(window.ArkaGraphEngine.Bezier.speedSample(240, params), 'bezier', params, 'speed');
    }

    function fitSpeedGraph() {
        if (AG.getCanvasViewport().mode !== 'speed') return false;
        AG.state.manualZoom = false;
        updateAutoFit(AG.getSamples(240));
        scheduleDraw();
        return true;
    }

    function zoomSpeedGraph(factor) {
        if (AG.getCanvasViewport().mode !== 'speed') return false;
        AG.state.manualZoom = true;
        AG.scaleY = Math.max(0.000001, Math.min(10, AG.scaleY * factor));
        scheduleDraw();
        return true;
    }

    function draw() {
        const canvas = AG.dom.canvas;
        const ctx = AG.ctx;
        const w = canvas.width, h = canvas.height;
        if (!w || !h || AG.state.activeView !== 'graph' || document.hidden) return;
        const padding = 24 * AG.dpr();
        const samples = AG.getSamples(240);
        const hoverSnapshot = AG.state.hoverPreviewPreset ? {
            engine: AG.state.hoverPreviewPreset.engine,
            params: AG.state.hoverPreviewPreset.params || {}
        } : null;
        const ghostSnapshot = hoverSnapshot || (AG.isGhostEnabled() ? AG.state.referenceCurve : null);
        const refSamples = ghostSnapshot ? AG.getSnapshotSamples(ghostSnapshot, 240) : [];
        updateAutoFit(samples);
        const speedTools = document.getElementById('canvas-speed-tools');
        if (speedTools) speedTools.classList.toggle('hidden', AG.getCanvasViewport().mode !== 'speed');
        ctx.clearRect(0, 0, w, h);
        if (!AG.hasGraphBackground || !AG.hasGraphBackground()) {
            ctx.fillStyle = AG.cssVar('--canvas-bg', '#111111');
            ctx.fillRect(0, 0, w, h);
        }
        drawGrid(padding, w, h);
        if (ghostSnapshot && refSamples.length) {
            ctx.save();
            drawReferenceCurve(refSamples, getReferenceViewport(ghostSnapshot, refSamples));
            ctx.restore();
        }
        drawSamples(samples, padding, h, w);
        if (AG.state.engine === 'bezier') drawBezierHandles();
        else if (AG.state.engine === 'custom') drawCustomAnchors();
        else drawEngineControlNode();
    }

    function resizeCanvas() {
        const container = AG.dom.canvasContainer;
        const ratio = AG.dpr();
        const width = Math.round(container.clientWidth * ratio);
        const height = Math.round(container.clientHeight * ratio);
        if (!width || !height) return;
        if (AG.dom.canvas.width !== width) AG.dom.canvas.width = width;
        if (AG.dom.canvas.height !== height) AG.dom.canvas.height = height;
        scheduleDraw();
    }

    function scheduleDraw() {
        if (pendingDraw !== null) return;
        pendingDraw = requestAnimationFrame(function () {
            pendingDraw = null;
            draw();
        });
    }

    window.addEventListener('unload', function () {
        if (pendingDraw !== null) cancelAnimationFrame(pendingDraw);
    });

    AG.getBezierSpeeds = getBezierSpeeds;
    AG.draw = scheduleDraw;
    AG.renderGraph = draw;
    AG.resizeCanvas = resizeCanvas;
    AG.getReferenceViewport = getReferenceViewport;
    AG.zoomReferenceViewport = zoomReferenceViewport;
    AG.resetReferenceViewport = resetReferenceViewport;
    AG.getFittedSpeedViewport = getFittedSpeedViewport;
    AG.fitSpeedGraph = fitSpeedGraph;
    AG.zoomSpeedGraph = zoomSpeedGraph;
})();
