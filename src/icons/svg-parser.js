(function (root) {
    'use strict';

    const KAPPA = 0.5522847498307936;

    function round3(n) {
        return Math.round(n * 1000) / 1000;
    }

    function mulMatrix(m1, m2) {
        return [
            m1[0] * m2[0] + m1[2] * m2[1],
            m1[1] * m2[0] + m1[3] * m2[1],
            m1[0] * m2[2] + m1[2] * m2[3],
            m1[1] * m2[2] + m1[3] * m2[3],
            m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
            m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
        ];
    }

    function applyMatrix(m, x, y) {
        return [
            m[0] * x + m[2] * y + m[4],
            m[1] * x + m[3] * y + m[5]
        ];
    }

    function parseTransform(str) {
        let cur = [1, 0, 0, 1, 0, 0];
        if (!str || typeof str !== 'string') return cur;
        const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/gi;
        let match;
        while ((match = re.exec(str)) !== null) {
            const fn = match[1].toLowerCase();
            const nums = (match[2].match(/[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?/gi) || []).map(Number);
            let next = [1, 0, 0, 1, 0, 0];
            if (fn === 'matrix' && nums.length >= 6) {
                next = nums.slice(0, 6);
            } else if (fn === 'translate' && nums.length >= 1) {
                next = [1, 0, 0, 1, nums[0] || 0, nums[1] || 0];
            } else if (fn === 'scale' && nums.length >= 1) {
                const sx = nums[0];
                const sy = nums.length >= 2 ? nums[1] : sx;
                next = [sx, 0, 0, sy, 0, 0];
            } else if (fn === 'rotate' && nums.length >= 1) {
                const rad = (nums[0] * Math.PI) / 180;
                const cos = Math.cos(rad);
                const sin = Math.sin(rad);
                if (nums.length >= 3) {
                    const cx = nums[1];
                    const cy = nums[2];
                    next = mulMatrix(
                        mulMatrix([1, 0, 0, 1, cx, cy], [cos, sin, -sin, cos, 0, 0]),
                        [1, 0, 0, 1, -cx, -cy]
                    );
                } else {
                    next = [cos, sin, -sin, cos, 0, 0];
                }
            } else if (fn === 'skewx' && nums.length >= 1) {
                next = [1, 0, Math.tan((nums[0] * Math.PI) / 180), 1, 0, 0];
            } else if (fn === 'skewy' && nums.length >= 1) {
                next = [1, Math.tan((nums[0] * Math.PI) / 180), 0, 1, 0, 0];
            }
            cur = mulMatrix(cur, next);
        }
        return cur;
    }

    function parseAttributes(attrStr) {
        const attrs = {};
        if (!attrStr) return attrs;
        const re = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
        let m;
        while ((m = re.exec(attrStr)) !== null) {
            attrs[m[1]] = m[2] !== undefined ? m[2] : (m[3] || '');
        }
        if (attrs.style) {
            const decls = attrs.style.split(';');
            for (let i = 0; i < decls.length; i++) {
                const parts = decls[i].split(':');
                if (parts.length >= 2) {
                    const key = parts[0].trim();
                    const val = parts.slice(1).join(':').trim();
                    if (key && !(key in attrs)) attrs[key] = val;
                }
            }
        }
        return attrs;
    }

    function arcToCubicSegments(x1, y1, rxIn, ryIn, phiDeg, largeArcFlag, sweepFlag, x2, y2) {
        if (Math.abs(x1 - x2) < 1e-6 && Math.abs(y1 - y2) < 1e-6) {
            return [];
        }
        let rx = Math.abs(rxIn);
        let ry = Math.abs(ryIn);
        if (rx < 1e-6 || ry < 1e-6) {
            return [{ type: 'L', x: x2, y: y2 }];
        }

        const phi = ((phiDeg % 360) * Math.PI) / 180;
        const cosPhi = Math.cos(phi);
        const sinPhi = Math.sin(phi);

        const dx2 = (x1 - x2) / 2;
        const dy2 = (y1 - y2) / 2;
        const x1p = cosPhi * dx2 + sinPhi * dy2;
        const y1p = -sinPhi * dx2 + cosPhi * dy2;

        const rx2 = rx * rx;
        const ry2 = ry * ry;
        const x1p2 = x1p * x1p;
        const y1p2 = y1p * y1p;

        const lambda = x1p2 / rx2 + y1p2 / ry2;
        if (lambda > 1) {
            const scale = Math.sqrt(lambda);
            rx *= scale;
            ry *= scale;
        }

        const rxSq = rx * rx;
        const rySq = ry * ry;
        const num = Math.max(0, rxSq * rySq - rxSq * y1p2 - rySq * x1p2);
        const den = rxSq * y1p2 + rySq * x1p2;
        const factor = den > 0 ? Math.sqrt(num / den) : 0;
        const sign = largeArcFlag === sweepFlag ? -1 : 1;
        const cxp = sign * factor * ((rx * y1p) / ry);
        const cyp = sign * factor * (-(ry * x1p) / rx);

        const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
        const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

        function vecAngle(ux, uy, vx, vy) {
            const dot = ux * vx + uy * vy;
            const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
            if (len === 0) return 0;
            const ratio = Math.max(-1, Math.min(1, dot / len));
            const ang = Math.acos(ratio);
            return ux * vy - uy * vx < 0 ? -ang : ang;
        }

        const vx = (x1p - cxp) / rx;
        const vy = (y1p - cyp) / ry;
        const wx = (-x1p - cxp) / rx;
        const wy = (-y1p - cyp) / ry;

        const theta1 = vecAngle(1, 0, vx, vy);
        let dTheta = vecAngle(vx, vy, wx, wy);
        if (!sweepFlag && dTheta > 0) dTheta -= Math.PI * 2;
        if (sweepFlag && dTheta < 0) dTheta += Math.PI * 2;

        const segments = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)));
        const delta = dTheta / segments;
        const alpha = (4 / 3) * Math.tan(delta / 4);
        const out = [];

        for (let i = 0; i < segments; i++) {
            const t1 = theta1 + i * delta;
            const t2 = t1 + delta;

            const cosT1 = Math.cos(t1);
            const sinT1 = Math.sin(t1);
            const cosT2 = Math.cos(t2);
            const sinT2 = Math.sin(t2);

            const p1x = cosT1 - alpha * sinT1;
            const p1y = sinT1 + alpha * cosT1;
            const p2x = cosT2 + alpha * sinT2;
            const p2y = sinT2 - alpha * cosT2;
            const pEx = cosT2;
            const pEy = sinT2;

            function mapEllipse(ex, ey) {
                const sx = ex * rx;
                const sy = ey * ry;
                return [
                    cx + cosPhi * sx - sinPhi * sy,
                    cy + sinPhi * sx + cosPhi * sy
                ];
            }

            const c1 = mapEllipse(p1x, p1y);
            const c2 = mapEllipse(p2x, p2y);
            const pe = mapEllipse(pEx, pEy);
            out.push({
                type: 'C',
                c1x: c1[0],
                c1y: c1[1],
                c2x: c2[0],
                c2y: c2[1],
                x: pe[0],
                y: pe[1]
            });
        }
        return out;
    }

    function tokenizePathData(d) {
        const tokens = [];
        const len = d.length;
        let i = 0;
        let curCmd = '';
        let arcArgIdx = 0;

        function skipSep() {
            while (i < len) {
                const ch = d.charCodeAt(i);
                if (ch === 32 || ch === 9 || ch === 10 || ch === 13 || ch === 44) {
                    i++;
                } else {
                    break;
                }
            }
        }

        while (i < len) {
            skipSep();
            if (i >= len) break;
            const ch = d[i];
            if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z')) {
                curCmd = ch;
                arcArgIdx = 0;
                tokens.push(ch);
                i++;
                continue;
            }
            if ((curCmd === 'A' || curCmd === 'a') && (arcArgIdx % 7 === 3 || arcArgIdx % 7 === 4)) {
                if (ch === '0' || ch === '1') {
                    tokens.push(Number(ch));
                    i++;
                    arcArgIdx++;
                    continue;
                }
            }
            const sub = d.slice(i);
            const numMatch = sub.match(/^[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/);
            if (numMatch) {
                tokens.push(parseFloat(numMatch[0]));
                i += numMatch[0].length;
                if (curCmd === 'A' || curCmd === 'a') arcArgIdx++;
            } else {
                i++;
            }
        }
        return tokens;
    }

    function parsePathDToSubpaths(d) {
        const tokens = tokenizePathData(String(d || ''));
        const subpaths = [];
        let curSub = null;
        let curX = 0;
        let curY = 0;
        let startX = 0;
        let startY = 0;
        let prevCmd = '';
        let prevC2x = 0;
        let prevC2y = 0;
        let prevQx = 0;
        let prevQy = 0;
        let i = 0;

        function startNewSubpath(x, y) {
            curSub = {
                points: [{ x: x, y: y, inX: x, inY: y, outX: x, outY: y }],
                closed: false
            };
            subpaths.push(curSub);
            curX = x;
            curY = y;
            startX = x;
            startY = y;
        }

        function appendLineTo(x, y) {
            if (!curSub) startNewSubpath(curX, curY);
            const last = curSub.points[curSub.points.length - 1];
            last.outX = last.x;
            last.outY = last.y;
            curSub.points.push({ x: x, y: y, inX: x, inY: y, outX: x, outY: y });
            curX = x;
            curY = y;
        }

        function appendCubicTo(c1x, c1y, c2x, c2y, x, y) {
            if (!curSub) startNewSubpath(curX, curY);
            const last = curSub.points[curSub.points.length - 1];
            last.outX = c1x;
            last.outY = c1y;
            curSub.points.push({ x: x, y: y, inX: c2x, inY: c2y, outX: x, outY: y });
            curX = x;
            curY = y;
        }

        let cmd = '';
        while (i < tokens.length) {
            if (typeof tokens[i] === 'string') {
                cmd = tokens[i++];
            } else if (!cmd) {
                i++;
                continue;
            }

            if (cmd === 'Z' || cmd === 'z') {
                if (curSub && curSub.points.length > 0) {
                    const first = curSub.points[0];
                    const last = curSub.points[curSub.points.length - 1];
                    if (curSub.points.length > 1 && Math.hypot(last.x - first.x, last.y - first.y) < 1e-3) {
                        first.inX = last.inX;
                        first.inY = last.inY;
                        curSub.points.pop();
                    }
                    curSub.closed = true;
                    curX = startX;
                    curY = startY;
                }
                prevCmd = cmd;
                cmd = '';
                continue;
            }

            if (typeof tokens[i] !== 'number') continue;

            if (cmd === 'M' || cmd === 'm') {
                const x = tokens[i++] + (cmd === 'm' ? curX : 0);
                const y = (tokens[i++] || 0) + (cmd === 'm' ? curY : 0);
                startNewSubpath(x, y);
                prevCmd = cmd;
                cmd = cmd === 'm' ? 'l' : 'L';
            } else if (cmd === 'L' || cmd === 'l') {
                const x = tokens[i++] + (cmd === 'l' ? curX : 0);
                const y = (tokens[i++] || 0) + (cmd === 'l' ? curY : 0);
                appendLineTo(x, y);
                prevCmd = cmd;
            } else if (cmd === 'H' || cmd === 'h') {
                const x = tokens[i++] + (cmd === 'h' ? curX : 0);
                appendLineTo(x, curY);
                prevCmd = cmd;
            } else if (cmd === 'V' || cmd === 'v') {
                const y = tokens[i++] + (cmd === 'v' ? curY : 0);
                appendLineTo(curX, y);
                prevCmd = cmd;
            } else if (cmd === 'C' || cmd === 'c') {
                const rel = cmd === 'c';
                const c1x = tokens[i++] + (rel ? curX : 0);
                const c1y = (tokens[i++] || 0) + (rel ? curY : 0);
                const c2x = (tokens[i++] || 0) + (rel ? curX : 0);
                const c2y = (tokens[i++] || 0) + (rel ? curY : 0);
                const x = (tokens[i++] || 0) + (rel ? curX : 0);
                const y = (tokens[i++] || 0) + (rel ? curY : 0);
                appendCubicTo(c1x, c1y, c2x, c2y, x, y);
                prevC2x = c2x;
                prevC2y = c2y;
                prevCmd = cmd;
            } else if (cmd === 'S' || cmd === 's') {
                const rel = cmd === 's';
                const hasPrevCubic = prevCmd === 'C' || prevCmd === 'c' || prevCmd === 'S' || prevCmd === 's';
                const c1x = hasPrevCubic ? (2 * curX - prevC2x) : curX;
                const c1y = hasPrevCubic ? (2 * curY - prevC2y) : curY;
                const c2x = tokens[i++] + (rel ? curX : 0);
                const c2y = (tokens[i++] || 0) + (rel ? curY : 0);
                const x = (tokens[i++] || 0) + (rel ? curX : 0);
                const y = (tokens[i++] || 0) + (rel ? curY : 0);
                appendCubicTo(c1x, c1y, c2x, c2y, x, y);
                prevC2x = c2x;
                prevC2y = c2y;
                prevCmd = cmd;
            } else if (cmd === 'Q' || cmd === 'q') {
                const rel = cmd === 'q';
                const qx = tokens[i++] + (rel ? curX : 0);
                const qy = (tokens[i++] || 0) + (rel ? curY : 0);
                const x = (tokens[i++] || 0) + (rel ? curX : 0);
                const y = (tokens[i++] || 0) + (rel ? curY : 0);
                const c1x = curX + (2 / 3) * (qx - curX);
                const c1y = curY + (2 / 3) * (qy - curY);
                const c2x = x + (2 / 3) * (qx - x);
                const c2y = y + (2 / 3) * (qy - y);
                appendCubicTo(c1x, c1y, c2x, c2y, x, y);
                prevQx = qx;
                prevQy = qy;
                prevCmd = cmd;
            } else if (cmd === 'T' || cmd === 't') {
                const rel = cmd === 't';
                const hasPrevQuad = prevCmd === 'Q' || prevCmd === 'q' || prevCmd === 'T' || prevCmd === 't';
                const qx = hasPrevQuad ? (2 * curX - prevQx) : curX;
                const qy = hasPrevQuad ? (2 * curY - prevQy) : curY;
                const x = tokens[i++] + (rel ? curX : 0);
                const y = (tokens[i++] || 0) + (rel ? curY : 0);
                const c1x = curX + (2 / 3) * (qx - curX);
                const c1y = curY + (2 / 3) * (qy - curY);
                const c2x = x + (2 / 3) * (qx - x);
                const c2y = y + (2 / 3) * (qy - y);
                appendCubicTo(c1x, c1y, c2x, c2y, x, y);
                prevQx = qx;
                prevQy = qy;
                prevCmd = cmd;
            } else if (cmd === 'A' || cmd === 'a') {
                const rel = cmd === 'a';
                const rx = tokens[i++];
                const ry = tokens[i++] || 0;
                const rot = tokens[i++] || 0;
                const largeArc = !!tokens[i++];
                const sweep = !!tokens[i++];
                const x = (tokens[i++] || 0) + (rel ? curX : 0);
                const y = (tokens[i++] || 0) + (rel ? curY : 0);
                const segs = arcToCubicSegments(curX, curY, rx, ry, rot, largeArc, sweep, x, y);
                for (let s = 0; s < segs.length; s++) {
                    const seg = segs[s];
                    if (seg.type === 'L') {
                        appendLineTo(seg.x, seg.y);
                    } else {
                        appendCubicTo(seg.c1x, seg.c1y, seg.c2x, seg.c2y, seg.x, seg.y);
                    }
                }
                prevCmd = cmd;
            } else {
                i++;
            }
        }
        return subpaths;
    }

    function buildEllipseSubpath(cx, cy, rx, ry) {
        if (rx <= 0 || ry <= 0) return [];
        const kx = KAPPA * rx;
        const ky = KAPPA * ry;
        return [{
            closed: true,
            points: [
                { x: cx + rx, y: cy, inX: cx + rx, inY: cy - ky, outX: cx + rx, outY: cy + ky },
                { x: cx, y: cy + ry, inX: cx + kx, inY: cy + ry, outX: cx - kx, outY: cy + ry },
                { x: cx - rx, y: cy, inX: cx - rx, inY: cy + ky, outX: cx - rx, outY: cy - ky },
                { x: cx, y: cy - ry, inX: cx - kx, inY: cy - ry, outX: cx + kx, outY: cy - ry }
            ]
        }];
    }

    function buildRectSubpath(x, y, w, h, rxIn, ryIn) {
        if (w <= 0 || h <= 0) return [];
        let rx = isNaN(rxIn) ? (isNaN(ryIn) ? 0 : ryIn) : rxIn;
        let ry = isNaN(ryIn) ? rx : ryIn;
        rx = Math.max(0, Math.min(w / 2, rx));
        ry = Math.max(0, Math.min(h / 2, ry));

        if (rx < 1e-4 && ry < 1e-4) {
            return [{
                closed: true,
                points: [
                    { x: x, y: y, inX: x, inY: y, outX: x, outY: y },
                    { x: x + w, y: y, inX: x + w, inY: y, outX: x + w, outY: y },
                    { x: x + w, y: y + h, inX: x + w, inY: y + h, outX: x + w, outY: y + h },
                    { x: x, y: y + h, inX: x, inY: y + h, outX: x, outY: y + h }
                ]
            }];
        }

        const kx = KAPPA * rx;
        const ky = KAPPA * ry;
        return [{
            closed: true,
            points: [
                { x: x + rx, y: y, inX: x + rx - kx, inY: y, outX: x + rx, outY: y },
                { x: x + w - rx, y: y, inX: x + w - rx, inY: y, outX: x + w - rx + kx, outY: y },
                { x: x + w, y: y + ry, inX: x + w, inY: y + ry - ky, outX: x + w, outY: y + ry },
                { x: x + w, y: y + h - ry, inX: x + w, inY: y + h - ry, outX: x + w, outY: y + h - ry + ky },
                { x: x + w - rx, y: y + h, inX: x + w - rx + kx, inY: y + h, outX: x + w - rx, outY: y + h },
                { x: x + rx, y: y + h, inX: x + rx, inY: y + h, outX: x + rx - kx, outY: y + h },
                { x: x, y: y + h - ry, inX: x, y: y + h - ry + ky, outX: x, outY: y + h - ry },
                { x: x, y: y + ry, inX: x, inY: y + ry, outX: x, outY: y + ry - ky }
            ]
        }];
    }

    function buildPolySubpath(pointsStr, closed) {
        const nums = (String(pointsStr || '').match(/[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g) || []).map(Number);
        if (nums.length < 4) return [];
        const pts = [];
        for (let i = 0; i + 1 < nums.length; i += 2) {
            const x = nums[i];
            const y = nums[i + 1];
            pts.push({ x: x, y: y, inX: x, inY: y, outX: x, outY: y });
        }
        return [{ closed: !!closed, points: pts }];
    }

    function resolveElementMode(styleState) {
        const fillVal = styleState.fill;
        const strokeVal = styleState.stroke;
        const hasStroke = !!(strokeVal && strokeVal !== 'none');
        const hasFill = fillVal ? (fillVal !== 'none') : !hasStroke;
        if (hasFill && hasStroke) return 'both';
        if (hasStroke) return 'stroke';
        return 'fill';
    }

    function parseIconToAE(iconData, targetSize) {
        if (!iconData || typeof iconData.body !== 'string') {
            return { width: targetSize || 256, height: targetSize || 256, paths: [] };
        }
        const viewW = Number(iconData.width) > 0 ? Number(iconData.width) : 24;
        const viewH = Number(iconData.height) > 0 ? Number(iconData.height) : 24;
        const size = Number(targetSize) > 0 ? Number(targetSize) : 256;
        const scale = size / Math.max(viewW, viewH);
        const halfW = viewW / 2;
        const halfH = viewH / 2;

        const stack = [{
            matrix: [1, 0, 0, 1, 0, 0],
            fill: '',
            stroke: '',
            lineCap: 'butt',
            lineJoin: 'miter',
            strokeWidth: ''
        }];

        const rawPaths = [];
        const tagRe = /<\s*(\/?)\s*([a-zA-Z0-9:_-]+)([^>]*?)(\/?)\s*>/g;
        let match;

        while ((match = tagRe.exec(iconData.body)) !== null) {
            const isClosing = match[1] === '/';
            const tag = match[2].toLowerCase();
            const attrText = match[3] || '';
            const selfClosing = match[4] === '/';

            if (isClosing) {
                if ((tag === 'g' || tag === 'svg') && stack.length > 1) {
                    stack.pop();
                }
                continue;
            }

            const parent = stack[stack.length - 1];
            const attrs = parseAttributes(attrText);
            const curState = {
                matrix: attrs.transform ? mulMatrix(parent.matrix, parseTransform(attrs.transform)) : parent.matrix,
                fill: attrs.fill !== undefined ? attrs.fill : parent.fill,
                stroke: attrs.stroke !== undefined ? attrs.stroke : parent.stroke,
                lineCap: attrs['stroke-linecap'] || parent.lineCap,
                lineJoin: attrs['stroke-linejoin'] || parent.lineJoin,
                strokeWidth: attrs['stroke-width'] || parent.strokeWidth
            };

            if ((tag === 'g' || tag === 'svg') && !selfClosing) {
                stack.push(curState);
                continue;
            }

            let subpaths = [];
            if (tag === 'path' && attrs.d) {
                subpaths = parsePathDToSubpaths(attrs.d);
            } else if (tag === 'circle') {
                const r = parseFloat(attrs.r || '0');
                subpaths = buildEllipseSubpath(parseFloat(attrs.cx || '0'), parseFloat(attrs.cy || '0'), r, r);
            } else if (tag === 'ellipse') {
                subpaths = buildEllipseSubpath(
                    parseFloat(attrs.cx || '0'),
                    parseFloat(attrs.cy || '0'),
                    parseFloat(attrs.rx || '0'),
                    parseFloat(attrs.ry || '0')
                );
            } else if (tag === 'rect') {
                subpaths = buildRectSubpath(
                    parseFloat(attrs.x || '0'),
                    parseFloat(attrs.y || '0'),
                    parseFloat(attrs.width || '0'),
                    parseFloat(attrs.height || '0'),
                    parseFloat(attrs.rx),
                    parseFloat(attrs.ry)
                );
            } else if (tag === 'line') {
                const x1 = parseFloat(attrs.x1 || '0');
                const y1 = parseFloat(attrs.y1 || '0');
                const x2 = parseFloat(attrs.x2 || '0');
                const y2 = parseFloat(attrs.y2 || '0');
                subpaths = [{
                    closed: false,
                    points: [
                        { x: x1, y: y1, inX: x1, inY: y1, outX: x1, outY: y1 },
                        { x: x2, y: y2, inX: x2, inY: y2, outX: x2, outY: y2 }
                    ]
                }];
            } else if (tag === 'polyline') {
                subpaths = buildPolySubpath(attrs.points, false);
            } else if (tag === 'polygon') {
                subpaths = buildPolySubpath(attrs.points, true);
            }

            if (subpaths.length > 0) {
                const mode = resolveElementMode(curState);
                for (let s = 0; s < subpaths.length; s++) {
                    const sub = subpaths[s];
                    if (!sub.points || sub.points.length === 0) continue;
                    const vertices = [];
                    const inTangents = [];
                    const outTangents = [];
                    for (let p = 0; p < sub.points.length; p++) {
                        const pt = sub.points[p];
                        const mv = applyMatrix(curState.matrix, pt.x, pt.y);
                        const mi = applyMatrix(curState.matrix, pt.inX, pt.inY);
                        const mo = applyMatrix(curState.matrix, pt.outX, pt.outY);

                        const vx = round3((mv[0] - halfW) * scale);
                        const vy = round3((mv[1] - halfH) * scale);
                        const ix = round3((mi[0] - mv[0]) * scale);
                        const iy = round3((mi[1] - mv[1]) * scale);
                        const ox = round3((mo[0] - mv[0]) * scale);
                        const oy = round3((mo[1] - mv[1]) * scale);

                        vertices.push([vx, vy]);
                        inTangents.push([ix, iy]);
                        outTangents.push([ox, oy]);
                    }
                    rawPaths.push({
                        vertices: vertices,
                        inTangents: inTangents,
                        outTangents: outTangents,
                        closed: !!sub.closed,
                        mode: mode,
                        lineCap: curState.lineCap || 'butt',
                        lineJoin: curState.lineJoin || 'miter'
                    });
                }
            }
        }

        return {
            width: size,
            height: size,
            viewWidth: viewW,
            viewHeight: viewH,
            paths: rawPaths
        };
    }

    function detectIconStyle(iconData) {
        const body = typeof iconData === 'string' ? iconData : (iconData && iconData.body ? iconData.body : '');
        if (!body) return 'fill';
        const hasStrokeAttr = /\bstroke\s*=\s*["'](?!none["'])[^"']+["']/i.test(body);
        const hasFillNone = /\bfill\s*=\s*["']none["']/i.test(body);
        const hasSolidFill = /\bfill\s*=\s*["'](?!none["'])[^"']+["']/i.test(body);
        if (hasStrokeAttr && !hasSolidFill) return 'stroke';
        if (hasStrokeAttr && hasFillNone && hasSolidFill) return 'mixed';
        if (hasStrokeAttr && hasSolidFill) return 'mixed';
        return 'fill';
    }

    root.ArkaGraphSvgParser = {
        parseIconToAE: parseIconToAE,
        parsePathDToSubpaths: parsePathDToSubpaths,
        detectIconStyle: detectIconStyle
    };
    if (root.AG) {
        root.AG.svgParser = root.ArkaGraphSvgParser;
    }
})(typeof window !== 'undefined' ? window : globalThis);
