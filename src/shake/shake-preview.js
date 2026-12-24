(function (root) {
    'use strict';

    function getAG() {
        return (typeof window !== 'undefined' && window.AG) || root.AG || {};
    }

    let animFrameId = null;
    let isPlaying = true;
    let speedMultiplier = 1.0;
    let previewTime = 0.0;
    let lastTimestamp = 0;
    let lastPaint = 0;
    const elements = {};
    function element(id) { return elements[id] || (elements[id] = document.getElementById(id)); }

    // Ghost trail buffer
    const TRAIL_LENGTH = 7;
    const ghostBuffer = [];

    // Oscilloscope history buffer
    const OSC_SAMPLES = 100;
    const oscHistory = [];

    function getShakeState() {
        const ag = getAG();
        if (ag.state && ag.state.shake) {
            return ag.state.shake;
        }
        if (root.ArkaGraphShakeDefaults) {
            return root.ArkaGraphShakeDefaults.DEFAULTS;
        }
        return {};
    }

    function renderViewfinderSkin(container, evaluated, state) {
        container.innerHTML = [
            '<div class="shake-pv-viewfinder">',
            '    <div class="pv-grid-line h1"></div>',
            '    <div class="pv-grid-line h2"></div>',
            '    <div class="pv-grid-line v1"></div>',
            '    <div class="pv-grid-line v2"></div>',
            '    <div class="pv-bracket tl"></div>',
            '    <div class="pv-bracket tr"></div>',
            '    <div class="pv-bracket bl"></div>',
            '    <div class="pv-bracket br"></div>',
            '    <div class="pv-crosshair"></div>',
            '    <div class="pv-center-badge">ARKA</div>',
            '</div>'
        ].join('');
    }

    function renderTextSkin(container, evaluated, state) {
        container.innerHTML = '<div class="shake-pv-text"><span class="shake-pv-text-word"></span></div>';
        container.querySelector('.shake-pv-text-word').textContent = state.previewText || 'ARKA';
    }

    function updateOscilloscope(evaluated) {
        const canvas = element('shake-oscilloscope');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Push new data point
        oscHistory.push({
            x: evaluated.x,
            y: evaluated.y,
            rot: evaluated.rotZ,
            env: evaluated.envelope
        });
        if (oscHistory.length > OSC_SAMPLES) {
            oscHistory.shift();
        }

        const w = canvas.width;
        const h = canvas.height;
        const midY = h / 2;

        ctx.clearRect(0, 0, w, h);

        // Center zero line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(w, midY);
        ctx.stroke();

        if (oscHistory.length < 2) return;

        const step = w / (OSC_SAMPLES - 1);

        // Draw X trace (Red)
        ctx.strokeStyle = 'rgba(255, 82, 82, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < oscHistory.length; i++) {
            const px = i * step;
            const py = midY - (oscHistory[i].x / 100) * (midY - 4);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Draw Y trace (Green)
        ctx.strokeStyle = 'rgba(76, 217, 100, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < oscHistory.length; i++) {
            const px = i * step;
            const py = midY - (oscHistory[i].y / 100) * (midY - 4);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Draw Rotation trace (Cyan)
        ctx.strokeStyle = 'rgba(52, 200, 255, 0.75)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        for (let i = 0; i < oscHistory.length; i++) {
            const px = i * step;
            const py = midY - (oscHistory[i].rot / 15) * (midY - 4);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Envelope highlight bar at top
        ctx.fillStyle = 'rgba(0, 196, 167, 0.5)';
        const lastEnv = oscHistory[oscHistory.length - 1].env || 0;
        ctx.fillRect(0, 0, w * lastEnv, 2);
    }

    function renderFrame(now) {
        const ag = getAG();
        const activeView = (ag.state && ag.state.activeView) || 'graph';
        if (!isPlaying || document.visibilityState === 'hidden' || activeView !== 'shake') {
            animFrameId = null;
            lastTimestamp = 0;
            return;
        }
        // Keep animation speed independent from monitor refresh rate; 30 paints
        // per second is sufficient for this small preview and its oscilloscope.
        if (lastPaint && now - lastPaint < 1000 / 30) {
            animFrameId = requestAnimationFrame(renderFrame);
            return;
        }
        lastPaint = now;

        if (!lastTimestamp) lastTimestamp = now;
        const delta = Math.min(0.1, (now - lastTimestamp) / 1000.0);
        lastTimestamp = now;

        previewTime += delta * speedMultiplier;

        const state = getShakeState();
        const demoDuration = state.trigger === 'custom' ? Math.max(0.001, state.customDuration || 2) :
            Math.max(2, (state.attack || 0) + (state.hold || 0) + (state.decay || 0) + 0.5);
        const cycle = demoDuration / (state.speed || 1) + 0.6;
        const localTime = previewTime % cycle;
        const markerMode = state.trigger === 'markers' || state.envelopeMode === 'hybridMarker';
        const sampleTime = markerMode || state.envelopeMode === 'constant' ? previewTime :
            localTime + (state.trigger === 'custom' ? (state.customStart || 0) : 0);
        const context = { markers: markerMode ? [{ time: previewTime - localTime, duration: 0 }] : [] };
        const evaluated = root.ArkaGraphShakeMath
            ? root.ArkaGraphShakeMath.evaluateShake(sampleTime, state, demoDuration, false, context)
            : { x: 0, y: 0, z: 0, rotZ: 0, rotX: 0, rotY: 0, scaleX: 0, scaleY: 0, skew: 0, skewAxis: 0, opacity: 0, envelope: 1, intensity: 1 };

        // Update target transform with comp-to-preview visual scale (0.35)
        const objectContainer = element('shake-preview-object');
        if (objectContainer) {
            // Apply 3D CSS transforms
            const tx = evaluated.x * 0.35;
            const ty = evaluated.y * 0.35;
            const tz = evaluated.z * 0.35;
            const rz = evaluated.rotZ;
            const rx = evaluated.rotX;
            const ry = evaluated.rotY;
            const sx = 1.0 + (evaluated.scaleX / 100.0);
            const sy = 1.0 + (evaluated.scaleY / 100.0);
            const sk = evaluated.skew;

            const transformStr = [
                'translate3d(' + tx.toFixed(2) + 'px, ' + ty.toFixed(2) + 'px, ' + tz.toFixed(2) + 'px)',
                'rotateZ(' + rz.toFixed(2) + 'deg)',
                'rotateX(' + rx.toFixed(2) + 'deg)',
                'rotateY(' + ry.toFixed(2) + 'deg)',
                'scale(' + sx.toFixed(3) + ', ' + sy.toFixed(3) + ')',
                'skewX(' + sk.toFixed(2) + 'deg)'
            ].join(' ');

            objectContainer.style.transform = transformStr;
            objectContainer.style.opacity = String(Math.max(0, 1.0 - (evaluated.opacity / 100.0)));

            // Re-render skin if changed or if inner DOM is empty
            const skin = state.previewSkin || 'viewfinder';
            if (objectContainer.dataset.renderedSkin !== skin || objectContainer.dataset.renderedText !== (state.previewText || '') || !objectContainer.firstElementChild) {
                objectContainer.dataset.renderedSkin = skin;
                objectContainer.dataset.renderedText = state.previewText || '';
                if (skin === 'text') renderTextSkin(objectContainer, evaluated, state);
                else renderViewfinderSkin(objectContainer, evaluated, state);
            }
        }

        // Render Ghost Trail
        const trailContainer = element('shake-preview-trail');
        if (trailContainer) {
            ghostBuffer.push({ x: evaluated.x, y: evaluated.y, rot: evaluated.rotZ });
            if (ghostBuffer.length > TRAIL_LENGTH) ghostBuffer.shift();

            while (trailContainer.children.length < TRAIL_LENGTH - 1) {
                const dot = document.createElement('div');
                dot.className = 'shake-trail-dot';
                trailContainer.appendChild(dot);
            }
            for (let i = 0; i < ghostBuffer.length - 1; i++) {
                const pt = ghostBuffer[i];
                const alpha = ((i + 1) / ghostBuffer.length) * 0.25;
                const dot = trailContainer.children[i];
                dot.style.transform = 'translate3d(' + (pt.x * 0.35).toFixed(1) + 'px, ' + (pt.y * 0.35).toFixed(1) + 'px, 0) rotate(' + pt.rot.toFixed(1) + 'deg)';
                dot.style.opacity = alpha.toFixed(2);
            }
        }

        // Update Live HUD Readouts
        const hudX = element('shake-hud-x');
        const hudY = element('shake-hud-y');
        const hudRot = element('shake-hud-rot');
        const hudScale = element('shake-hud-scale');
        const meterBar = element('shake-hud-meter-fill');

        if (hudX) hudX.textContent = 'X:' + (evaluated.x >= 0 ? '+' : '') + evaluated.x.toFixed(1);
        if (hudY) hudY.textContent = 'Y:' + (evaluated.y >= 0 ? '+' : '') + evaluated.y.toFixed(1);
        if (hudRot) hudRot.textContent = 'R:' + (evaluated.rotZ >= 0 ? '+' : '') + evaluated.rotZ.toFixed(1) + '°';
        if (hudScale) {
            const scDisplay = 100 + (evaluated.scaleX);
            hudScale.textContent = 'S:' + Math.round(scDisplay) + '%';
        }
        if (meterBar) {
            const pct = Math.min(100, Math.round(evaluated.intensity * 100));
            meterBar.style.width = pct + '%';
        }

        // Update Oscilloscope canvas
        updateOscilloscope(evaluated);

        animFrameId = requestAnimationFrame(renderFrame);
    }

    function start() {
        if (!animFrameId && isPlaying && !document.hidden && getAG().state.activeView === 'shake') {
            lastTimestamp = performance.now();
            lastPaint = 0;
            animFrameId = requestAnimationFrame(renderFrame);
        }
    }

    function stop() {
        if (animFrameId) {
            cancelAnimationFrame(animFrameId);
            animFrameId = null;
        }
    }

    function triggerHit() {
        previewTime = 0.0;
        ghostBuffer.length = 0;
        oscHistory.length = 0;
        const trail = element('shake-preview-trail');
        if (trail) Array.prototype.forEach.call(trail.children, function (dot) { dot.style.opacity = '0'; });
    }

    function setSpeed(speed) {
        speedMultiplier = speed;
    }

    function togglePlay() {
        isPlaying = !isPlaying;
        if (isPlaying) {
            start();
        } else {
            stop();
        }
        return isPlaying;
    }

    const shakePreviewApi = {
        start: start,
        stop: stop,
        triggerHit: triggerHit,
        setSpeed: setSpeed,
        togglePlay: togglePlay,
        isPlaying: function () { return isPlaying; },
        getTime: function () { return previewTime; },
        resetTime: function () { previewTime = 0; }
    };

    root.ArkaGraphShakePreview = shakePreviewApi;
    window.addEventListener('unload', stop);
    const ag = getAG();
    if (ag) {
        ag.shakePreview = shakePreviewApi;
    }
})(window);
