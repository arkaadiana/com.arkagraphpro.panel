(function (root) {
    'use strict';
    const springIds = ['swingingRotate', 'rubberBand', 'retailElasticPop', 'marqueeSnapBounce'];
    const popIds = ['overshootPop', 'chaoticRandom', 'shinobiStrike', 'spinPop', 'floatPop', 'scatterExplode', 'magneticSnap', 'spiralVortex', 'zoomDive3D', 'whipSwing', 'zoomRandom3D', 'zoomRotate3D', 'ransomSlap', 'nikeWhipPunch', 'billboardFlip3D', 'squashAdStamp', 'kineticItalicRush', 'flashAdSnap'];
    const randomIds = ['chaoticRandom', 'cyberCoding', 'cyberDataGlitch', 'scatterExplode', 'neonPulse', 'datamoshTear', 'zoomRandom3D', 'ransomSlap', 'cinemaFadeDrift'];
    const stepIds = ['cyberCoding', 'cyberDataGlitch', 'neonPulse', 'datamoshTear'];
    const visualScale = 0.35;
    let frameId = null, startedAt = 0, lastPaint = 0;
    let current = null;

    // Demo random order is deterministic. AE's seedRandom sequence is host-specific.
    function randomFraction(index, out) {
        const n = Math.sin((index + (out ? 999 : 0)) * 127.1) * 43758.5453;
        return n - Math.floor(n);
    }

    // Mirrors arkaGraphBuildIn/OutAmountExpression without changing host behavior.
    // Time is relative to the start of the phase; duration is its marker span.
    function amount(id, out, time, duration, index, total, power, delay, randomValue) {
        const markerDur = Math.max(0.01, duration);
        const maxStagger = markerDur * 0.7;
        const ratio = Math.max(0, Math.min(100, delay)) / 100;
        const isStep = stepIds.indexOf(id) !== -1;
        const random = randomIds.indexOf(id) !== -1;
        let totalDelay, myDelay;
        if (random) {
            totalDelay = maxStagger * Math.min(1, ratio * 1.25);
            myDelay = (randomValue === undefined ? randomFraction(index, out) : randomValue) * totalDelay;
        } else if (isStep) {
            totalDelay = Math.max(0.02, maxStagger * Math.min(1, Math.max(0.05, ratio * 1.3)));
            myDelay = total > 1 ? (index - 1) * totalDelay / (total - 1) : 0;
        } else {
            totalDelay = Math.min(maxStagger, (total - 1) * delay / 1000);
            myDelay = total > 1 ? (index - 1) * totalDelay / (total - 1) : 0;
        }
        const dur = Math.max(0.05, markerDur - totalDelay);
        const t = time - myDelay;
        const mult = Math.max(0.1, power / 100);
        if (out) {
            if (t <= 0) return 0;
            const p = Math.min(1, t / dur);
            if (isStep) return 1;
            const eased = Math.pow(p, Math.max(1, mult * 3));
            return springIds.indexOf(id) !== -1 || popIds.indexOf(id) !== -1 ? eased - Math.sin(p * Math.PI) * mult * 0.45 : eased;
        }
        if (t < 0) return 1;
        if (t >= dur) return 0;
        const p = t / dur;
        if (isStep) return 0;
        if (id === 'brushSlam') {
            const slamP = Math.min(1, p * 1.45);
            const slam = slamP < 1 ? (1 - Math.pow(1 - slamP, 5)) * (1 + 0.03 * mult) :
                1 + 0.03 * mult * Math.max(0, 1 - (p - 0.68) * 3.5);
            return 1 - slam;
        }
        if (springIds.indexOf(id) !== -1) return Math.cos(t * 1.5 * mult * 2 * Math.PI / dur) * Math.exp(-t * (4 / Math.max(0.2, mult)) / dur) * mult;
        if (popIds.indexOf(id) !== -1) {
            const c1 = 1.70158 * mult, q = p - 1;
            return -((c1 + 1) * Math.pow(q, 3) + c1 * Math.pow(q, 2));
        }
        return Math.pow(1 - Math.min(1, p), Math.max(1, power / 100 * 4));
    }

    function phaseAnimator(payload, out) {
        const anim = JSON.parse(JSON.stringify(payload.animator || {}));
        const id = payload.id;
        if (out) {
            if (anim.position) {
                if (id === 'gravityCrush') anim.position[1] *= -1;
                if (['shinobiStrike', 'whipSwing', 'datamoshTear'].indexOf(id) !== -1) { anim.position[0] *= -1; anim.position[1] *= -1; }
            }
            if (['chaoticRandom', 'scatterExplode', 'spiralVortex', 'whipSwing', 'zoomRotate3D', 'swingingRotate'].indexOf(id) !== -1) anim.rotation = -(anim.rotation || 0);
            if (id === 'zoomRotate3D' || id === 'zoomDive3D' || id === 'billboardFlip3D') anim.rotationX = -(anim.rotationX || 0);
            if (id === 'zoomRotate3D') anim.rotationY = -(anim.rotationY || 0);
            if (anim.orientation) anim.orientation = anim.orientation.map(function (v) { return -v; });
            anim.skew = -(anim.skew || 0);
        }
        if (id === 'zoomRandom3D' && anim.positionZ !== undefined) anim.position = [0, 0, out ? -anim.positionZ : anim.positionZ];
        return anim;
    }

    // Tracking Amount is an animator spacing contribution, not permanent
    // Character-panel letter spacing. Before & After shares each adjacent pair.
    function trackingOffsets(tracking, scale) {
        const offsets = [0];
        for (let i = 1; i < tracking.length; i++) offsets.push(offsets[i - 1] + (tracking[i - 1] + tracking[i]) * 0.5 * scale);
        const center = offsets[offsets.length - 1] * 0.5;
        return offsets.map(function (v) { return v - center; });
    }

    function scatterPosition(payload, out, time, duration, index, fractions) {
        const power = payload.power === undefined ? 100 : Number(payload.power);
        const delay = payload.delay === undefined ? 35 : Number(payload.delay);
        const values = fractions || [randomFraction(index, out), randomFraction(index + (out ? 777 : 111), false),
            randomFraction(index + (out ? 777 : 111) + 71.3, false), randomFraction(index + (out ? 777 : 111) + 142.6, false)];
        const totalDelay = Math.max(0.01, duration) * 0.7 * Math.min(1, Math.max(0.05, Math.max(0, Math.min(100, delay)) / 100 * 1.25));
        const t = time - values[0] * totalDelay;
        let v = out ? 0 : 1;
        if (t >= 0) {
            const p = Math.min(1, t / Math.max(0.05, Math.max(0.01, duration) - totalDelay));
            const mult = Math.max(0.1, power / 100);
            if (out) v = Math.pow(p, 4) - Math.sin(p * Math.PI) * mult * 0.45;
            else { const c1 = 1.70158 * mult, q = p - 1; v = -((c1 + 1) * Math.pow(q, 3) + c1 * q * q); }
        }
        return [(values[1] * 1600 - 800) * power / 100 * v, (values[2] * 1000 - 500) * power / 100 * v,
            (values[3] * 600 - 300) * power / 100 * v];
    }

    function getUnitMode(payload) {
        const b = payload && payload.advanced && payload.advanced.basedOn ? Number(payload.advanced.basedOn) : 1;
        if (b === 4) return 'line';
        if (b === 3) return 'word';
        return 'char';
    }

    function evaluate(payload, time, count, unitMode) {
        count = count || 4;
        const duration = Math.max(0.01, Number(payload.duration) || 0.6);
        const power = payload.power === undefined ? 100 : Number(payload.power);
        const delay = payload.delay === undefined ? 35 : Number(payload.delay);
        const mode = payload.animMode || 'both';
        const outStart = (mode === 'out' ? 0 : duration) + 0.8;
        const clock = payload.id === 'ransomSlap' ? Math.floor(time * 12) / 12 : time;
        const inAnim = phaseAnimator(payload, false), outAnim = phaseAnimator(payload, true);
        const chars = [], tracking = [];
        const isMultiUnit = unitMode === 'word' || unitMode === 'line';
        for (let i = 1; i <= count; i++) {
            const grouped = !isMultiUnit && payload.advanced && (payload.advanced.basedOn === 3 || payload.advanced.basedOn === 4);
            const selectorIndex = grouped ? 1 : i, selectorTotal = grouped ? 1 : count;
            const a = mode === 'out' ? 0 : amount(payload.id, false, clock, duration, selectorIndex, selectorTotal, power, delay);
            const b = mode === 'in' ? 0 : amount(payload.id, true, clock - outStart, duration, selectorIndex, selectorTotal, power, delay);
            const p0 = inAnim.position || [0, 0, 0], p1 = outAnim.position || [0, 0, 0];
            const s0 = inAnim.scale || [100, 100, 100], s1 = outAnim.scale || [100, 100, 100];
            const o0 = inAnim.orientation || [0, 0, 0], o1 = outAnim.orientation || [0, 0, 0];
            const b0 = inAnim.blur || [0, 0], b1 = outAnim.blur || [0, 0];
            const char = {
                amountIn: a, amountOut: b,
                x: p0[0] * a + p1[0] * b, y: p0[1] * a + p1[1] * b, z: (p0[2] || 0) * a + (p1[2] || 0) * b,
                sx: (1 + (s0[0] / 100 - 1) * a) * (1 + (s1[0] / 100 - 1) * b),
                sy: (1 + (s0[1] / 100 - 1) * a) * (1 + (s1[1] / 100 - 1) * b),
                rx: ((inAnim.rotationX || 0) + o0[0]) * a + ((outAnim.rotationX || 0) + o1[0]) * b,
                ry: ((inAnim.rotationY || 0) + o0[1]) * a + ((outAnim.rotationY || 0) + o1[1]) * b,
                rz: ((inAnim.rotation || 0) + o0[2]) * a + ((outAnim.rotation || 0) + o1[2]) * b,
                skew: (inAnim.skew || 0) * a + (outAnim.skew || 0) * b,
                blurX: (b0[0] || 0) * a + (b1[0] || 0) * b,
                blurY: (b0[1] || 0) * a + (b1[1] || 0) * b,
                opacity: Math.max(0, Math.min(1, (1 + ((inAnim.opacity === undefined ? 100 : inAnim.opacity) / 100 - 1) * a) *
                    (1 + ((outAnim.opacity === undefined ? 100 : outAnim.opacity) / 100 - 1) * b)))
            };
            if (payload.id === 'scatterExplode') {
                const pin = mode === 'out' ? [0, 0, 0] : scatterPosition(payload, false, clock, duration, i);
                const pout = mode === 'in' ? [0, 0, 0] : scatterPosition(payload, true, clock - outStart, duration, i);
                char.x = pin[0] + pout[0]; char.y = pin[1] + pout[1]; char.z = pin[2] + pout[2];
            }
            if (payload.id === 'ransomSlap' && mode !== 'out') char.rz += (randomFraction(i * 97, false) * 2 - 1) * (payload.staticRandomTilt || 8);
            tracking.push((inAnim.tracking || 0) * a + (outAnim.tracking || 0) * b);
            chars.push(char);
        }
        const offsets = unitMode === 'line' ? tracking.map(function () { return 0; }) : trackingOffsets(tracking, visualScale);
        chars.forEach(function (char, i) { char.tracking = tracking[i]; char.trackingX = offsets[i]; });
        return chars;
    }

    function renderAt(time) {
        if (!current) return;
        const unitMode = current.unitMode || 'char';
        const chars = evaluate(current.payload, time, current.spans.length, unitMode);
        chars.forEach(function (c, i) {
            const span = current.spans[i];
            if (!span) return;
            const tx = unitMode === 'line' ? c.x * visualScale : (c.x * visualScale + c.trackingX);
            span.style.transform = 'translate3d(' + tx.toFixed(3) + 'px,' + (c.y * visualScale).toFixed(3) + 'px,' + (c.z * visualScale).toFixed(3) + 'px) ' +
                'rotateZ(' + c.rz.toFixed(3) + 'deg) rotateY(' + c.ry.toFixed(3) + 'deg) rotateX(' + c.rx.toFixed(3) + 'deg) ' +
                'skewX(' + c.skew.toFixed(3) + 'deg) scale(' + c.sx.toFixed(4) + ',' + c.sy.toFixed(4) + ')';
            span.style.letterSpacing = (unitMode === 'word' || unitMode === 'line') && Math.abs(c.tracking) > 0.05
                ? (c.tracking * 0.14).toFixed(2) + 'px'
                : '';
            const blurPx = ((c.blurX || 0) + (c.blurY || 0)) * 0.14;
            span.style.filter = blurPx > 0.05 ? ('blur(' + blurPx.toFixed(2) + 'px)') : '';
            span.style.opacity = String(c.opacity);
        });
    }

    function visible() {
        const ag = root.AG;
        return !document.hidden && ag.state.activeView === 'text' && ag.state.activeTextSubView === 'animation';
    }
    function tick(now) {
        frameId = null;
        if (!current || !visible()) return;
        if (!lastPaint || now - lastPaint >= 1000 / 30) {
            lastPaint = now;
            renderAt(((now - startedAt) / 1000) % current.cycle);
        }
        frameId = requestAnimationFrame(tick);
    }
    function stop() { if (frameId !== null) cancelAnimationFrame(frameId); frameId = null; }
    function buildPreviewHtml(unitMode) {
        if (unitMode === 'line') {
            return '<span>ARKA STUDIO</span><span>CREATIVE MOTION</span><span>PRO EDITION</span>';
        }
        if (unitMode === 'word') {
            return '<span>MAKE</span><span>IT</span><span>MOVE</span>';
        }
        return '<span>A</span><span>R</span><span>K</span><span>A</span>';
    }
    function start(container, payload) {
        const unitMode = getUnitMode(payload);
        const previousTime = current && frameId !== null ? (performance.now() - startedAt) / 1000 : 0;
        const same = current && current.container === container && current.payload.id === payload.id && current.unitMode === unitMode && container.classList.contains('ag-text-motion-preview');
        stop();
        container.className = 'ag-text-motion-preview' + (unitMode === 'word' ? ' ag-pv-word' : (unitMode === 'line' ? ' ag-pv-line' : ''));
        container.style.letterSpacing = '';
        container.style.perspective = '800px';
        if (!same) container.innerHTML = buildPreviewHtml(unitMode);
        const duration = Math.max(0.01, Number(payload.duration) || 0.6);
        const cycle = duration * (payload.animMode === 'both' ? 2 : 1) + 1.2;
        current = { container: container, payload: payload, unitMode: unitMode, spans: Array.from(container.children), cycle: cycle };
        startedAt = performance.now() - (same ? previousTime % cycle * 1000 : 0);
        lastPaint = 0;
        renderAt(same ? previousTime % cycle : 0);
        if (visible()) frameId = requestAnimationFrame(tick);
    }

    root.ArkaGraphTextPreview = { amount: amount, evaluate: evaluate, trackingOffsets: trackingOffsets, randomFraction: randomFraction, scatterPosition: scatterPosition,
        start: start, stop: stop, renderAt: renderAt, isRunning: function () { return frameId !== null; } };
    if (root.addEventListener) root.addEventListener('unload', stop);
})(window);
