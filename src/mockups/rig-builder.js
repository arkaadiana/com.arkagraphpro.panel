(function (root) {
    'use strict';

    const AE_GLTF_NATIVE_PX_PER_METER = 515;
    const SCREEN_FRONT_CLEARANCE_METERS = 0.0004;
    const SCREEN_FIT_INSET = 0.994;

    function blenderToGltfMeters(v) {
        return [Number(v[0]) || 0, Number(v[2]) || 0, -(Number(v[1]) || 0)];
    }

    function blenderToAeMeters(v) {
        return [Number(v[0]) || 0, -(Number(v[2]) || 0), Number(v[1]) || 0];
    }

    function gltfToAeMeters(v) {
        return [Number(v[0]) || 0, -(Number(v[1]) || 0), -(Number(v[2]) || 0)];
    }

    function scaleVec3(v, factor) {
        return [v[0] * factor, v[1] * factor, v[2] * factor];
    }

    function rotateAroundX(v, deg) {
        const rad = (Number(deg) || 0) * Math.PI / 180;
        const c = Math.cos(rad);
        const s = Math.sin(rad);
        return [
            v[0],
            v[1] * c - v[2] * s,
            v[1] * s + v[2] * c
        ];
    }

    function formatPartRoleLabel(role) {
        const raw = String(role || 'main').trim();
        if (!raw || raw === 'main') return 'Body';
        return raw.charAt(0).toUpperCase() + raw.slice(1);
    }

    function computeScreenCenterBlenderMeters(manifest, openAngleDeg) {
        if (manifest && manifest.hasHinge && manifest.hingePivotMeters && manifest.screenLocalOffsetFromHingeMeters) {
            const angle = Number.isFinite(Number(openAngleDeg))
                ? Number(openAngleDeg)
                : Number(manifest.defaultOpenAngleDeg || manifest.screenTiltDegX || 90);
            const rest = Number.isFinite(Number(manifest.lidRestOpenAngleDeg)) ? Number(manifest.lidRestOpenAngleDeg) : 90;
            const deltaDeg = rest - angle;
            const rotated = rotateAroundX(manifest.screenLocalOffsetFromHingeMeters, deltaDeg);
            return [
                manifest.hingePivotMeters[0] + rotated[0],
                manifest.hingePivotMeters[1] + rotated[1],
                manifest.hingePivotMeters[2] + rotated[2]
            ];
        }
        return (manifest && Array.isArray(manifest.screenCenterMeters))
            ? manifest.screenCenterMeters.slice()
            : [0, 0, 0];
    }

    function resolveScalePxPerMeter(manifest, compWidth, compHeight, overrideScale) {
        const manual = Number(overrideScale);
        if (Number.isFinite(manual) && manual > 0) return manual;
        const body = manifest && manifest.bodySizeMeters ? manifest.bodySizeMeters : null;
        const maxExtent = Math.max(
            body ? (Number(body.width) || 0) : 0,
            body ? (Number(body.height) || 0) : 0,
            Number(manifest && manifest.totalHeightMeters) || 0,
            Number(manifest && manifest.screenPhysicalSizeMeters && manifest.screenPhysicalSizeMeters.height) || 0,
            0.15
        );
        const compMin = Math.min(Number(compWidth) || 1920, Number(compHeight) || 1080);
        return Math.round((compMin * 0.62) / maxExtent);
    }

    function buildPartEntries(manifest, pxPerMeter) {
        const parts = manifest && manifest.parts ? manifest.parts : {};
        const roles = Object.keys(parts);
        const deviceLabel = String((manifest && manifest.label) || (manifest && manifest.deviceId) || 'Device');
        const scale = Number(pxPerMeter) > 0 ? Number(pxPerMeter) : AE_GLTF_NATIVE_PX_PER_METER;
        const out = [];
        for (let i = 0; i < roles.length; i++) {
            const role = roles[i];
            const entry = parts[role];
            if (!entry) continue;
            const attachToHinge = Boolean(manifest.hasHinge && role === 'lid');
            const centerGltf = Array.isArray(entry.bboxCenterGltfMeters) && entry.bboxCenterGltfMeters.length >= 3
                ? entry.bboxCenterGltfMeters
                : [0, 0, 0];
            const centerAePx = scaleVec3(gltfToAeMeters(centerGltf), scale);
            const localX = attachToHinge ? 0 : Math.round((-centerAePx[0]) * 100) / 100;
            const localY = attachToHinge ? 0 : Math.round((-centerAePx[1]) * 100) / 100;
            const localZ = attachToHinge ? 0 : Math.round((-centerAePx[2]) * 100) / 100;
            out.push({
                role: role,
                file: entry.file,
                path: entry.path,
                exists: entry.exists !== false,
                layerName: deviceLabel + ' - ' + formatPartRoleLabel(role) + ' (3D)',
                parentRole: attachToHinge ? 'hinge' : 'root',
                bboxCenterAePx: centerAePx,
                localPositionPx: [localX, localY, localZ],
                localRotationDeg: [0, 0, 0]
            });
        }
        return out;
    }

    function buildRigSpec(manifest, options) {
        if (!manifest || !manifest.deviceId) return null;
        const opts = options && typeof options === 'object' ? options : {};
        const compWidth = Number(opts.compWidth) > 0 ? Number(opts.compWidth) : 1920;
        const compHeight = Number(opts.compHeight) > 0 ? Number(opts.compHeight) : 1080;
        const pxPerMeter = resolveScalePxPerMeter(manifest, compWidth, compHeight, opts.scalePxPerMeter);
        const compCenter = [compWidth * 0.5, compHeight * 0.5, 0];
        const deviceLabel = String(manifest.label || manifest.deviceId);
        const modelScalePct = Math.round(((pxPerMeter / AE_GLTF_NATIVE_PX_PER_METER) * 100) * 100) / 100;

        const activeOpenAngle = manifest.hasHinge
            ? (Number.isFinite(Number(opts.openAngleDeg)) ? Number(opts.openAngleDeg) : Number(manifest.defaultOpenAngleDeg || manifest.screenTiltDegX || 90))
            : Number(manifest.screenTiltDegX || 0);
        const hingeRotDegX = manifest.hasHinge
            ? (Number(manifest.lidRestOpenAngleDeg || 90) - activeOpenAngle)
            : 0;

        const worldScreenBlender = computeScreenCenterBlenderMeters(manifest, activeOpenAngle);
        const worldScreenOffsetPx = scaleVec3(blenderToAeMeters(worldScreenBlender), pxPerMeter);

        const physW = manifest.screenPhysicalSizeMeters ? Number(manifest.screenPhysicalSizeMeters.width) : 0.1;
        const physH = manifest.screenPhysicalSizeMeters ? Number(manifest.screenPhysicalSizeMeters.height) : 0.1;
        const screenW = Math.max(1, Number(manifest.screenWidthPx) || 1920);
        const screenH = Math.max(1, Number(manifest.screenHeightPx) || 1080);
        const screenScaleX = (physW * pxPerMeter * SCREEN_FIT_INSET / screenW) * 100;
        const screenScaleY = (physH * pxPerMeter * SCREEN_FIT_INSET / screenH) * 100;
        const screenUniformScale = (screenScaleX + screenScaleY) * 0.5;
        const clearanceMeters = manifest.hasHinge ? 0.0006 : SCREEN_FRONT_CLEARANCE_METERS;
        const clearancePx = clearanceMeters * pxPerMeter;

        let hingeSpec = null;
        let screenLocalOffsetPx = worldScreenOffsetPx.slice();
        let screenLocalRotX = Number(manifest.screenTiltDegX) || 0;

        if (manifest.hasHinge && manifest.hingePivotMeters) {
            const pivotOffsetPx = scaleVec3(blenderToAeMeters(manifest.hingePivotMeters), pxPerMeter);
            hingeSpec = {
                nullName: deviceLabel + ' - Lid Hinge',
                axis: manifest.hingeAxis || 'X',
                pivotMetersBlender: manifest.hingePivotMeters.slice(),
                pivotPositionOffsetPx: pivotOffsetPx,
                lidRestOpenAngleDeg: Number(manifest.lidRestOpenAngleDeg || 90),
                defaultOpenAngleDeg: Number(manifest.defaultOpenAngleDeg || 105),
                openAngleDeg: activeOpenAngle,
                xRotationDeg: hingeRotDegX,
                sliderName: 'Lid Open Angle',
                minAngleDeg: 0,
                maxAngleDeg: 135
            };
            const screenLocalMeters = manifest.screenLocalOffsetFromHingeMeters || [0, 0, 0];
            screenLocalOffsetPx = scaleVec3(blenderToAeMeters(screenLocalMeters), pxPerMeter);
            screenLocalOffsetPx[2] -= clearancePx;
            screenLocalRotX = 0;
        } else {
            const clearanceVec = rotateAroundX([0, 0, -clearancePx], screenLocalRotX);
            screenLocalOffsetPx[0] += clearanceVec[0];
            screenLocalOffsetPx[1] += clearanceVec[1];
            screenLocalOffsetPx[2] += clearanceVec[2];
        }

        const builtParts = buildPartEntries(manifest, pxPerMeter);
        if (hingeSpec) {
            const basePart = builtParts.find(function (p) { return p.role === 'base'; });
            if (basePart && Array.isArray(basePart.bboxCenterAePx)) {
                hingeSpec.pivotPositionOffsetPx[0] -= basePart.bboxCenterAePx[0];
                hingeSpec.pivotPositionOffsetPx[1] -= basePart.bboxCenterAePx[1];
                hingeSpec.pivotPositionOffsetPx[2] -= basePart.bboxCenterAePx[2];
            }
        } else if (builtParts.length) {
            const hostPart = builtParts.find(function (p) { return p.role === 'main'; }) || builtParts[0];
            if (hostPart && Array.isArray(hostPart.bboxCenterAePx)) {
                screenLocalOffsetPx[0] -= hostPart.bboxCenterAePx[0];
                screenLocalOffsetPx[1] -= hostPart.bboxCenterAePx[1];
                screenLocalOffsetPx[2] -= hostPart.bboxCenterAePx[2];
            }
        }

        const rootShiftY = hingeSpec
            ? Math.round(0.075 * pxPerMeter)
            : 0;

        const glareOpacity = Number.isFinite(Number(opts.glareOpacity))
            ? Math.max(0, Math.min(100, Number(opts.glareOpacity)))
            : 35;
        const glareAngle = Number.isFinite(Number(opts.glareAngle)) ? Number(opts.glareAngle) : -28;
        const bezelShadow = Number.isFinite(Number(opts.bezelShadow))
            ? Math.max(0, Math.min(100, Number(opts.bezelShadow)))
            : 25;

        const preset = String(opts.preset || 'full');
        const featOpts = opts.features && typeof opts.features === 'object' ? opts.features : {};
        const addStudioLight = typeof featOpts.studioLights === 'boolean'
            ? featOpts.studioLights
            : (opts.addStudioLight !== false);
        const enableGlassGlare = typeof featOpts.glassGlare === 'boolean'
            ? featOpts.glassGlare
            : (opts.enableGlassGlare !== false);
        const enableAdaptiveGlare = typeof featOpts.adaptiveGlare === 'boolean'
            ? featOpts.adaptiveGlare
            : (opts.adaptiveGlare !== false);
        const enableBezelShadow = typeof featOpts.bezelShadow === 'boolean'
            ? featOpts.bezelShadow
            : (opts.enableBezelShadow !== false);
        const enableRoundedMask = typeof featOpts.roundedMask === 'boolean'
            ? featOpts.roundedMask
            : (opts.enableRoundedMask !== false);
        const useSelectedLayer = typeof featOpts.useSelectedLayer === 'boolean'
            ? featOpts.useSelectedLayer
            : (opts.useSelectedLayer !== false);
        const rawFit = String(opts.selectedFitMode || featOpts.selectedFitMode || 'cover').toLowerCase();
        const selectedFitMode = (rawFit === 'contain' || rawFit === 'keep') ? rawFit : 'cover';

        return {
            deviceId: manifest.deviceId,
            label: deviceLabel,
            originConvention: manifest.originConvention || '',
            originMode: manifest.originMode || 'origin',
            preset: preset,
            scalePxPerMeter: pxPerMeter,
            aeNativePxPerMeter: AE_GLTF_NATIVE_PX_PER_METER,
            modelScalePct: modelScalePct,
            compWidth: compWidth,
            compHeight: compHeight,
            rootOffsetY: rootShiftY,
            rootPosition: [compCenter[0], compCenter[1] + rootShiftY, 0],
            rootNullName: deviceLabel + ' - Rig Control',
            insertAtCti: opts.insertAtCti !== false,
            addStudioLight: addStudioLight,
            features: {
                studioLights: addStudioLight,
                glassGlare: enableGlassGlare,
                adaptiveGlare: enableAdaptiveGlare,
                bezelShadow: enableBezelShadow,
                roundedMask: enableRoundedMask,
                useSelectedLayer: useSelectedLayer,
                selectedFitMode: selectedFitMode,
                insertAtCti: opts.insertAtCti !== false
            },
            lighting: {
                glareOpacity: glareOpacity,
                glareAngle: glareAngle,
                adaptiveGlare: enableAdaptiveGlare,
                bezelShadow: bezelShadow,
                studioLightIntensity: 100
            },
            parts: builtParts,
            hinge: hingeSpec,
            screen: {
                layerName: deviceLabel + ' - Screen',
                compName: deviceLabel + ' - Screen',
                widthPx: screenW,
                heightPx: screenH,
                physicalSizeMeters: { width: physW, height: physH },
                scalePct: [screenScaleX, screenScaleY, screenUniformScale],
                recessMeters: Number(manifest.screenRecessMeters) || 0.0017,
                cornerRadiusMeters: Number(manifest.screenCornerRadiusMeters) || 0,
                cornerRadiusCompPx: Math.round(((Number(manifest.screenCornerRadiusMeters) || 0) / physW) * screenW),
                cornerRadiusPx: Math.round((Number(manifest.screenCornerRadiusMeters) || 0) * pxPerMeter / (screenUniformScale / 100)),
                tiltDegX: Number(manifest.screenTiltDegX) || 0,
                parentRole: hingeSpec ? 'hinge' : 'root',
                localPositionPx: screenLocalOffsetPx,
                localRotationDeg: [screenLocalRotX, 0, 0],
                worldCenterMetersBlender: worldScreenBlender,
                worldCenterOffsetPx: worldScreenOffsetPx
            }
        };
    }

    root.ArkaGraphMockupRig = {
        AE_GLTF_NATIVE_PX_PER_METER: AE_GLTF_NATIVE_PX_PER_METER,
        blenderToGltfMeters: blenderToGltfMeters,
        blenderToAeMeters: blenderToAeMeters,
        gltfToAeMeters: gltfToAeMeters,
        rotateAroundX: rotateAroundX,
        computeScreenCenterBlenderMeters: computeScreenCenterBlenderMeters,
        resolveScalePxPerMeter: resolveScalePxPerMeter,
        buildRigSpec: buildRigSpec
    };
})(typeof window !== 'undefined' ? window : globalThis);
