(function () {

    'use strict';

    window.TEXT_PRESETS = {

        // ─── CLEAN ───────────────────────────────────────────────
        slideFade: {
            id: 'slideFade', category: 'clean', name: 'Slide Fade',
            hint: 'Clean professional directional reveal', duration: 0.6,
            directional: true, defaultDirection: 'up',
            animator: { position: [0, 85, 0], scale: [100, 100, 100], opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 85, easeLow: 15, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        trackingSpread: {
            id: 'trackingSpread', category: 'clean', name: 'Tracking Spread',
            hint: 'Cinematic wide atmosphere', duration: 1.2,
            directional: false,
            animator: { position: [0, 0, 0], scale: [100, 100, 100], opacity: 0, tracking: 60 },
            advanced: { shape: 2, easeHigh: 75, easeLow: 25, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        typewriterCursor: {
            id: 'typewriterCursor', category: 'clean', name: 'Typewriter Cursor',
            hint: 'Typing reveal with blinking line cursor', duration: 1.4,
            directional: false,
            cursorChar: '|',
            cursorBlinkRate: 3.0,
            cursorStable: true,
            cursorColorMode: 'inherit',
            cursorCustomColor: null,
            animator: { position: [0, 0, 0], scale: [100, 100, 100], opacity: 0, tracking: 0 },
            advanced: { shape: 1, easeHigh: 0, easeLow: 0, basedOn: 1, smoothness: 0, randomizeOrder: false }
        },

        // ─── KINETIC ─────────────────────────────────────────────
        overshootPop: {
            id: 'overshootPop', category: 'kinetic', name: 'Overshoot Pop',
            hint: 'Snappy elastic bounce', duration: 0.5,
            directional: false,
            animator: { position: [0, 0, 0], scale: [0, 0, 100], opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        spinPop: {
            id: 'spinPop', category: 'kinetic', name: 'Spin Pop',
            hint: 'Rotate and scale overshoot', duration: 0.6,
            directional: false,
            animator: { position: [0, 0, 0], scale: [0, 0, 100], rotation: -90, opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        floatPop: {
            id: 'floatPop', category: 'kinetic', name: 'Float Pop',
            hint: 'Buoyant rise with scale snap', duration: 0.7,
            directional: true, defaultDirection: 'up',
            animator: { position: [0, 60, 0], scale: [50, 50, 100], opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        swingingRotate: {
            id: 'swingingRotate', category: 'kinetic', name: 'Swinging Rotate',
            hint: 'Dynamic rotation bounce', duration: 0.8,
            directional: true, defaultDirection: 'up',
            animator: { position: [0, 45, 0], scale: [100, 100, 100], rotation: -60, opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        magneticSnap: {
            id: 'magneticSnap', category: 'kinetic', name: 'Magnetic Snap',
            hint: 'Wide tracking snaps into place', duration: 0.7,
            directional: false,
            animator: { position: [0, 0, 0], scale: [120, 120, 100], opacity: 0, tracking: 80 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        // ─── AMV ─────────────────────────────────────────────────
        chaoticRandom: {
            id: 'chaoticRandom', category: 'amv', name: 'Chaotic Random',
            hint: 'Randomized fast popup', duration: 0.9,
            directional: false,
            animator: { position: [0, 0, 0], scale: [0, 0, 100], rotation: 45, opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: true }
        },

        shinobiStrike: {
            id: 'shinobiStrike', category: 'amv', name: 'Shinobi Strike',
            hint: 'Fast diagonal slash', duration: 0.5,
            directional: true, defaultDirection: 'left',
            animator: { position: [-100, 80, 0], scale: [100, 100, 100], rotation: -25, opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 100, easeLow: 0, basedOn: 1, smoothness: 50, randomizeOrder: false }
        },

        cyberCoding: {
            id: 'cyberCoding', category: 'amv', name: 'Cyber Coding',
            hint: 'Aggressive random datamosh', duration: 0.8,
            directional: false,
            animator: { position: [20, -15, 0], scale: [120, 110, 100], opacity: 0, tracking: 0 },
            advanced: { shape: 1, easeHigh: 100, easeLow: 0, basedOn: 1, smoothness: 0, randomizeOrder: true }
        },

        cyberDataGlitch: {
            id: 'cyberDataGlitch', category: 'amv', name: 'Cyber Data Glitch',
            hint: 'Choppy datamosh with matrix tracking', duration: 0.8,
            directional: false,
            animator: { position: [25, -15, 0], scale: [120, 110, 100], opacity: 0, tracking: -12 },
            advanced: { shape: 1, easeHigh: 100, easeLow: 0, basedOn: 1, smoothness: 0, randomizeOrder: true }
        },

        scatterExplode: {
            id: 'scatterExplode', category: 'amv', name: 'Scatter Explode',
            hint: 'Multi-directional particle burst', duration: 0.8,
            directional: false,
            animator: { position: [0, 0, 0], scale: [0, 0, 100], rotation: 90, opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: true }
        },

        spiralVortex: {
            id: 'spiralVortex', category: 'amv', name: 'Spiral Vortex',
            hint: 'Massive scale spin and pull', duration: 0.8,
            directional: false,
            animator: { position: [0, -50, 0], scale: [300, 300, 100], rotation: 180, opacity: 0, tracking: 40 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        rubberBand: {
            id: 'rubberBand', category: 'amv', name: 'Rubber Band',
            hint: 'Extreme squash and stretch snap', duration: 0.7,
            directional: false,
            animator: { position: [0, 0, 0], scale: [400, 20, 100], opacity: 0, tracking: -20 },
            advanced: { shape: 2, easeHigh: 95, easeLow: 5, basedOn: 1, smoothness: 70, randomizeOrder: false }
        },

        zoomDive3D: {
            id: 'zoomDive3D', category: 'amv', name: '3D Zoom Dive',
            hint: 'Aggressive impact from camera', duration: 0.6,
            directional: false,
            animator: { position: [0, 0, 0], scale: [1500, 1500, 100], opacity: 0, tracking: 100 },
            advanced: { shape: 2, easeHigh: 100, easeLow: 0, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        whipSwing: {
            id: 'whipSwing', category: 'amv', name: 'Whip Swing',
            hint: 'Angled rotational whip entry', duration: 0.7,
            directional: true, defaultDirection: 'right',
            animator: { position: [500, -300, 0], scale: [100, 100, 100], rotation: 75, opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        zoomRandom3D: {
            id: 'zoomRandom3D', category: 'amv', name: '3D Zoom Random',
            hint: 'Chaotic deep scale pop', duration: 0.8,
            directional: false,
            animator: { position: [0, 0, 0], positionZ: 1200, scale: [600, 600, 100], orientation: [90, 90, 45], opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: true }
        },

        zoomRotate3D: {
            id: 'zoomRotate3D', category: 'amv', name: '3D Zoom Rotate',
            hint: 'Tumbling 3D space entry', duration: 0.9,
            directional: false,
            animator: { position: [0, 0, 800], scale: [400, 400, 100], rotationX: 90, rotationY: 45, orientation: [0, 30, 0], opacity: 0, tracking: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        // ─── COLLAGE / GRUNGE ────────────────────────────────────
        ransomSlap: {
            id: 'ransomSlap', category: 'collage', name: 'Ransom Collage Slap',
            hint: '12 FPS stop-motion sticker slap with cutout tilt', duration: 0.55,
            directional: false,
            staticRandomTilt: 8,
            posterizeFps: 12,
            animator: { position: [0, -18, 0], scale: [185, 185, 100], rotation: -14, opacity: 0, tracking: 4 },
            advanced: { shape: 1, easeHigh: 90, easeLow: 10, basedOn: 1, smoothness: 0, randomizeOrder: true }
        },

        brushSlam: {
            id: 'brushSlam', category: 'collage', name: 'Brush Stroke Slam',
            hint: 'Fast brush scale slam with sharp skew & hard stop', duration: 0.45,
            directional: false,
            animator: { position: [-25, 12, 0], scale: [230, 230, 100], skew: -22, skewAxis: 12, rotation: -6, opacity: 0, tracking: -6 },
            advanced: { shape: 2, easeHigh: 98, easeLow: 5, basedOn: 3, smoothness: 25, randomizeOrder: false }
        },

        softRise: {
            id: 'softRise', category: 'clean', name: 'Soft Editorial Rise',
            hint: 'Gentle upward float with subtle tracking settle', duration: 0.75,
            directional: true,
            animator: { position: [0, 32, 0], opacity: 0, tracking: 8 },
            advanced: { shape: 2, easeHigh: 85, easeLow: 25, basedOn: 3, smoothness: 100, randomizeOrder: false }
        },

        stretchDrop: {
            id: 'stretchDrop', category: 'kinetic', name: 'Elastic Stretch Drop',
            hint: 'Vertical squash-stretch snap into baseline', duration: 0.5,
            directional: true,
            animator: { position: [0, -70, 0], scale: [75, 165, 100], opacity: 0 },
            advanced: { shape: 2, easeHigh: 95, easeLow: 15, basedOn: 1, smoothness: 80, randomizeOrder: false }
        },

        skewGlitch: {
            id: 'skewGlitch', category: 'amv', name: 'Kinetic Skew Slice',
            hint: 'Aggressive diagonal skew snap with random glyph order', duration: 0.35,
            directional: true,
            animator: { position: [90, 0, 0], skew: 42, skewAxis: 0, scale: [125, 90, 100], opacity: 0 },
            advanced: { shape: 1, easeHigh: 96, easeLow: 8, basedOn: 1, smoothness: 35, randomizeOrder: true }
        },

        appleFocusPull: {
            id: 'appleFocusPull', category: 'commercial', name: 'Apple Focus Pull',
            hint: 'Keynote lens defocus settle per word with subtle breath', duration: 0.85,
            directional: false,
            animator: { position: [0, 0, 0], scale: [106, 106, 100], blur: [22, 22], tracking: 18, opacity: 0 },
            advanced: { shape: 2, easeHigh: 88, easeLow: 18, basedOn: 3, smoothness: 100, randomizeOrder: false }
        },

        nikeWhipPunch: {
            id: 'nikeWhipPunch', category: 'commercial', name: 'Brand Punch Whip',
            hint: 'Fast sport-ad horizontal whip with motion smear and slant', duration: 0.45,
            directional: true, defaultDirection: 'left',
            animator: { position: [-140, 0, 0], skew: -18, skewAxis: 0, blur: [28, 0], opacity: 0 },
            advanced: { shape: 2, easeHigh: 96, easeLow: 8, basedOn: 3, smoothness: 75, randomizeOrder: false }
        },

        luxuryTrackingGlide: {
            id: 'luxuryTrackingGlide', category: 'commercial', name: 'Luxury Veil Glide',
            hint: 'Editorial fashion reveal with wide tracking and soft blur', duration: 1.15,
            directional: true, defaultDirection: 'up',
            animator: { position: [0, 26, 0], blur: [12, 12], tracking: 55, opacity: 0 },
            advanced: { shape: 2, easeHigh: 80, easeLow: 25, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        saasHeroReveal: {
            id: 'saasHeroReveal', category: 'commercial', name: 'SaaS Hero Lift',
            hint: 'Clean tech product launch headline lift per word', duration: 0.65,
            directional: true, defaultDirection: 'up',
            animator: { position: [0, 48, 0], blur: [0, 14], tracking: -4, opacity: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 15, basedOn: 3, smoothness: 100, randomizeOrder: false }
        },

        billboardFlip3D: {
            id: 'billboardFlip3D', category: 'commercial', name: '3D Flip Callout',
            hint: 'Crisp 3D X-axis panel flip per word for promo specs', duration: 0.7,
            directional: false,
            animator: { position: [0, 24, 0], rotationX: 78, blur: [0, 8], opacity: 0 },
            advanced: { shape: 2, easeHigh: 90, easeLow: 12, basedOn: 3, smoothness: 85, randomizeOrder: false }
        },

        retailElasticPop: {
            id: 'retailElasticPop', category: 'commercial', name: 'Retail Promo Pop',
            hint: 'High-CTR commercial badge spring scale pop per word', duration: 0.55,
            directional: false,
            animator: { position: [0, 25, 0], scale: [30, 30, 100], opacity: 0 },
            advanced: { shape: 2, easeHigh: 92, easeLow: 10, basedOn: 3, smoothness: 80, randomizeOrder: false }
        },

        squashAdStamp: {
            id: 'squashAdStamp', category: 'commercial', name: 'Squash Stamp Hit',
            hint: 'Punchy commercial squash-and-stretch word impact', duration: 0.48,
            directional: false,
            animator: { position: [0, -36, 0], scale: [165, 45, 100], opacity: 0 },
            advanced: { shape: 2, easeHigh: 95, easeLow: 8, basedOn: 3, smoothness: 75, randomizeOrder: false }
        },

        editorialCurtain: {
            id: 'editorialCurtain', category: 'commercial', name: 'Editorial Curtain',
            hint: 'Sleek lateral sweep with horizontal blur trail', duration: 0.85,
            directional: true, defaultDirection: 'right',
            animator: { position: [42, 0, 0], blur: [20, 0], tracking: 24, opacity: 0 },
            advanced: { shape: 2, easeHigh: 86, easeLow: 18, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        kineticItalicRush: {
            id: 'kineticItalicRush', category: 'commercial', name: 'Italic Rush Skew',
            hint: 'Dynamic automotive & sport slant rush into upright lock', duration: 0.5,
            directional: true, defaultDirection: 'right',
            animator: { position: [120, 0, 0], skew: -32, skewAxis: 0, blur: [24, 0], opacity: 0 },
            advanced: { shape: 2, easeHigh: 94, easeLow: 10, basedOn: 3, smoothness: 80, randomizeOrder: false }
        },

        horizonSplitDrop: {
            id: 'horizonSplitDrop', category: 'commercial', name: 'Line Curtain Drop',
            hint: 'Broadcast multi-line headline drop with optical scale', duration: 0.65,
            directional: true, defaultDirection: 'down',
            animator: { position: [0, -52, 0], scale: [112, 112, 100], blur: [0, 16], opacity: 0 },
            advanced: { shape: 2, easeHigh: 88, easeLow: 16, basedOn: 4, smoothness: 95, randomizeOrder: false }
        },

        apertureScaleIn: {
            id: 'apertureScaleIn', category: 'commercial', name: 'Aperture Lens In',
            hint: 'Optical iris zoom-out settle with soft lens blur', duration: 0.75,
            directional: false,
            animator: { position: [0, 0, 0], scale: [145, 145, 100], blur: [18, 18], tracking: 14, opacity: 0 },
            advanced: { shape: 2, easeHigh: 85, easeLow: 20, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        marqueeSnapBounce: {
            id: 'marqueeSnapBounce', category: 'commercial', name: 'Marquee Elastic Snap',
            hint: 'Trailer headline spring tracking collapse with stretch', duration: 0.65,
            directional: false,
            animator: { position: [0, 0, 0], scale: [82, 118, 100], tracking: 95, opacity: 0 },
            advanced: { shape: 2, easeHigh: 92, easeLow: 10, basedOn: 1, smoothness: 85, randomizeOrder: false }
        },

        cinemaFadeDrift: {
            id: 'cinemaFadeDrift', category: 'commercial', name: 'Cinema Shimmer Fade',
            hint: 'Refined random glyph defocus shimmer for film & brand credits', duration: 0.9,
            directional: false,
            animator: { position: [0, 0, 0], blur: [10, 10], tracking: 10, opacity: 0 },
            advanced: { shape: 2, easeHigh: 82, easeLow: 22, basedOn: 1, smoothness: 100, randomizeOrder: true }
        },

        flashAdSnap: {
            id: 'flashAdSnap', category: 'commercial', name: 'Ad Beat Step Cut',
            hint: 'Snappy beat-synced scale slam per word for social & promo reels', duration: 0.4,
            directional: false,
            animator: { position: [0, 0, 0], scale: [155, 155, 100], blur: [14, 14], tracking: 22, opacity: 0 },
            advanced: { shape: 2, easeHigh: 96, easeLow: 5, basedOn: 3, smoothness: 60, randomizeOrder: false }
        },

        silkVeilFade: {
            id: 'silkVeilFade', category: 'clean', name: 'Silk Veil Fade',
            hint: 'Silky per-character soft dissolve with minimal micro rise', duration: 0.95,
            directional: true, defaultDirection: 'up',
            animator: { position: [0, 16, 0], blur: [16, 16], opacity: 0 },
            advanced: { shape: 2, easeHigh: 82, easeLow: 22, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        velvetSlideIn: {
            id: 'velvetSlideIn', category: 'clean', name: 'Velvet Horizon Glide',
            hint: 'Smooth lateral slide with gentle tracking and motion blur settle', duration: 0.9,
            directional: true, defaultDirection: 'left',
            animator: { position: [-46, 0, 0], blur: [14, 0], tracking: 14, opacity: 0 },
            advanced: { shape: 2, easeHigh: 85, easeLow: 20, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        cloudBreathWord: {
            id: 'cloudBreathWord', category: 'clean', name: 'Cloud Breath Word',
            hint: 'Airy word-by-word soft zoom breathe into sharp focus', duration: 1.0,
            directional: false,
            animator: { scale: [108, 108, 100], blur: [12, 12], opacity: 0 },
            advanced: { shape: 2, easeHigh: 80, easeLow: 25, basedOn: 3, smoothness: 100, randomizeOrder: false }
        },

        whisperLineRise: {
            id: 'whisperLineRise', category: 'clean', name: 'Whisper Line Rise',
            hint: 'Smooth broadcast per-line baseline reveal with soft edge blur', duration: 0.85,
            directional: true, defaultDirection: 'up',
            animator: { position: [0, 34, 0], blur: [0, 10], opacity: 0 },
            advanced: { shape: 2, easeHigh: 84, easeLow: 20, basedOn: 4, smoothness: 100, randomizeOrder: false }
        },

        satinCompress: {
            id: 'satinCompress', category: 'clean', name: 'Satin Tracking Ease',
            hint: 'Silky letter-spacing collapse from wide editorial spacing', duration: 1.1,
            directional: false,
            animator: { scale: [96, 96, 100], blur: [8, 8], tracking: 48, opacity: 0 },
            advanced: { shape: 2, easeHigh: 80, easeLow: 24, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        cinematicDriftUp: {
            id: 'cinematicDriftUp', category: 'commercial', name: 'Cinematic Drift Up',
            hint: 'Smooth film-title upward drift with airy tracking and blur', duration: 1.2,
            directional: true, defaultDirection: 'up',
            animator: { position: [0, 28, 0], blur: [14, 14], tracking: 22, opacity: 0 },
            advanced: { shape: 2, easeHigh: 82, easeLow: 22, basedOn: 3, smoothness: 100, randomizeOrder: false }
        },

        featherScaleBloom: {
            id: 'featherScaleBloom', category: 'commercial', name: 'Feather Scale Bloom',
            hint: 'Smooth optical bloom scale from 88% into crisp focus', duration: 0.9,
            directional: false,
            animator: { scale: [88, 88, 100], blur: [18, 18], opacity: 0 },
            advanced: { shape: 2, easeHigh: 85, easeLow: 20, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        atelierDropSmooth: {
            id: 'atelierDropSmooth', category: 'commercial', name: 'Atelier Smooth Drop',
            hint: 'Minimalist luxury top-down glide per word without bounce', duration: 0.95,
            directional: true, defaultDirection: 'down',
            animator: { position: [0, -30, 0], blur: [0, 12], opacity: 0 },
            advanced: { shape: 2, easeHigh: 86, easeLow: 20, basedOn: 3, smoothness: 100, randomizeOrder: false }
        },

        prismMistSweep: {
            id: 'prismMistSweep', category: 'commercial', name: 'Mist Blur Sweep',
            hint: 'Smooth horizontal mist reveal across characters with wide blur', duration: 1.0,
            directional: true, defaultDirection: 'right',
            animator: { position: [36, 0, 0], blur: [26, 4], tracking: 16, opacity: 0 },
            advanced: { shape: 2, easeHigh: 82, easeLow: 22, basedOn: 1, smoothness: 100, randomizeOrder: false }
        },

        monolithLineSlide: {
            id: 'monolithLineSlide', category: 'commercial', name: 'Monolith Line Glide',
            hint: 'Smooth agency horizontal reveal line by line with directional blur', duration: 0.85,
            directional: true, defaultDirection: 'left',
            animator: { position: [-68, 0, 0], blur: [18, 0], opacity: 0 },
            advanced: { shape: 2, easeHigh: 86, easeLow: 18, basedOn: 4, smoothness: 100, randomizeOrder: false }
        }

    };

})();