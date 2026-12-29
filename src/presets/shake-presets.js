(function (root) {
    'use strict';

    const SHAKE_DEFAULT_PRESETS = [
        {
            id: 'subtle-handheld',
            name: 'Subtle Handheld',
            category: 'SUBTLE',
            chips: ['SMOOTH', 'ORGANIC'],
            params: {
                type: 'smooth',
                octaves: 1,
                frequency: 4.5,
                speed: 1.0,
                holdFps: 0,
                posX: 8,
                posY: 6,
                posZ: 0,
                direction: 'both',
                rotZ: 0.8,
                scaleAmount: 0,
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'cinematic-handheld',
            name: 'Cinematic Handheld',
            category: 'CINEMATIC',
            chips: ['CAMERA', 'DRIFT'],
            params: {
                type: 'smooth',
                octaves: 2,
                frequency: 3.2,
                speed: 1.0,
                holdFps: 0,
                posX: 18,
                posY: 14,
                posZ: 0,
                direction: 'both',
                rotZ: 1.5,
                scaleAmount: 2,
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'micro-jitter',
            name: 'Micro Jitter',
            category: 'SUBTLE',
            chips: ['32HZ', 'TEXTURE'],
            params: {
                type: 'rough',
                octaves: 1,
                frequency: 32.0,
                speed: 1.0,
                holdFps: 0,
                posX: 4,
                posY: 4,
                posZ: 0,
                direction: 'both',
                rotZ: 0.4,
                scaleAmount: 0,
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'impact-hit',
            name: 'Impact Hit',
            category: 'IMPACT',
            chips: ['HIT', 'DECAY'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 18.0,
                speed: 1.0,
                holdFps: 0,
                posX: 15,
                posY: 45,
                posZ: 0,
                direction: 'both',
                rotZ: 3.5,
                scaleAmount: 8,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'impact',
                decay: 0.5,
                decayCurve: 'ease'
            }
        },
        {
            id: 'heavy-punch',
            name: 'Heavy Punch',
            category: 'IMPACT',
            chips: ['SLAM', 'Y-BIAS'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 14.0,
                speed: 1.0,
                holdFps: 0,
                posX: 10,
                posY: 70,
                posZ: 0,
                biasY: -1,
                direction: 'vertical',
                rotZ: 4.0,
                scaleAmount: 14,
                scaleMode: 'pulse',
                skewAmount: 2,
                opacityFlicker: 0,
                envelopeMode: 'impact',
                decay: 0.65,
                decayCurve: 'expo'
            }
        },
        {
            id: 'earthquake',
            name: 'Earthquake',
            category: 'IMPACT',
            chips: ['ROUGH', '3 OCT'],
            params: {
                type: 'rough',
                octaves: 3,
                frequency: 6.5,
                speed: 1.2,
                holdFps: 0,
                posX: 55,
                posY: 40,
                posZ: 0,
                direction: 'both',
                rotZ: 4.5,
                scaleAmount: 5,
                skewAmount: 3,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'explosion-blast',
            name: 'Explosion Blast',
            category: 'IMPACT',
            chips: ['FORCE', 'ROTATION'],
            params: {
                type: 'rough',
                octaves: 2,
                frequency: 16.0,
                speed: 1.0,
                holdFps: 0,
                posX: 80,
                posY: 80,
                posZ: 0,
                direction: 'both',
                rotZ: 8.0,
                scaleAmount: 18,
                scaleMode: 'pulse',
                skewAmount: 4,
                opacityFlicker: 0,
                envelopeMode: 'impact',
                decay: 1.2,
                decayCurve: 'expo'
            }
        },
        {
            id: 'camera-bump',
            name: 'Camera Bump',
            category: 'CINEMATIC',
            chips: ['SPRING', 'SOFT'],
            params: {
                type: 'smooth',
                octaves: 1,
                frequency: 8.0,
                speed: 1.0,
                holdFps: 0,
                posX: 20,
                posY: 18,
                posZ: 0,
                direction: 'both',
                rotZ: 1.8,
                scaleAmount: 3,
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'impact',
                decay: 0.4,
                decayCurve: 'ease'
            }
        },
        {
            id: 'bass-drop',
            name: 'Bass Drop',
            category: 'AMV',
            chips: ['MARKER', 'PULSE'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 22.0,
                speed: 1.0,
                holdFps: 0,
                posX: 10,
                posY: 35,
                posZ: 0,
                direction: 'both',
                rotZ: 2.5,
                scaleAmount: 15,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.45,
                decayCurve: 'ease'
            }
        },
        {
            id: 'glitch-stutter',
            name: 'Glitch Stutter',
            category: 'GLITCH',
            chips: ['8 FPS', 'FLICKER'],
            params: {
                type: 'rough',
                octaves: 2,
                frequency: 24.0,
                speed: 1.0,
                holdFps: 8,
                posX: 40,
                posY: 15,
                posZ: 0,
                direction: 'both',
                rotZ: 2.0,
                scaleAmount: 6,
                skewAmount: 8,
                skewAxis: 90,
                opacityFlicker: 30,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'hyper-vibrate',
            name: 'Hyper Vibrate',
            category: 'GLITCH',
            chips: ['45 HZ', 'SINE'],
            params: {
                type: 'sine',
                octaves: 1,
                frequency: 45.0,
                speed: 1.0,
                holdFps: 0,
                posX: 6,
                posY: 6,
                posZ: 0,
                direction: 'both',
                rotZ: 1.2,
                scaleAmount: 2,
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'drunk-sway',
            name: 'Drunk Sway',
            category: 'CINEMATIC',
            chips: ['SLOW', 'WIDE'],
            params: {
                type: 'sine',
                octaves: 1,
                frequency: 1.8,
                speed: 1.0,
                holdFps: 0,
                posX: 35,
                posY: 12,
                posZ: 0,
                direction: 'both',
                rotZ: 5.5,
                scaleAmount: 3,
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'horizontal-whip',
            name: 'Horizontal Whip',
            category: 'AMV',
            chips: ['HORIZ', 'WHIP'],
            params: {
                type: 'smooth',
                octaves: 1,
                frequency: 14.0,
                speed: 1.0,
                holdFps: 0,
                posX: 90,
                posY: 0,
                posZ: 0,
                direction: 'horizontal',
                rotZ: 2.5,
                scaleAmount: 4,
                skewAmount: 6,
                skewAxis: 0,
                opacityFlicker: 0,
                envelopeMode: 'impact',
                decay: 0.5,
                decayCurve: 'ease'
            }
        },
        {
            id: 'engine-rumble',
            name: 'Engine Rumble',
            category: 'SUBTLE',
            chips: ['28 HZ', 'MOTOR'],
            params: {
                type: 'rough',
                octaves: 2,
                frequency: 28.0,
                speed: 1.0,
                holdFps: 0,
                posX: 12,
                posY: 10,
                posZ: 0,
                direction: 'both',
                rotZ: 0.7,
                scaleAmount: 1,
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'footstep-bob',
            name: 'Footstep Bob',
            category: 'SUBTLE',
            chips: ['WALK', 'VERT'],
            params: {
                type: 'sine',
                octaves: 1,
                frequency: 3.5,
                speed: 1.0,
                holdFps: 0,
                posX: 4,
                posY: 22,
                posZ: 0,
                biasY: 1,
                direction: 'vertical',
                rotZ: 1.0,
                scaleAmount: 2,
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'amv-beat-shake',
            name: 'Beat Shake',
            category: 'AMV',
            chips: ['BEAT', 'IMPACT'],
            params: {
                type: 'rough',
                octaves: 2,
                frequency: 18.0,
                speed: 1.0,
                holdFps: 0,
                posX: 30,
                posY: 30,
                posZ: 0,
                direction: 'both',
                rotZ: 3.0,
                scaleAmount: 10,
                scaleMode: 'pulse',
                skewAmount: 4,
                skewAxis: 45,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.35,
                decayCurve: 'expo'
            }
        },
        {
            id: 'amv-y-slam',
            name: 'Vertical Slam',
            category: 'AMV',
            chips: ['Y-SLAM', 'BASS'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 24.0,
                speed: 1.0,
                holdFps: 0,
                posX: 6,
                posY: 85,
                posZ: 0,
                biasY: -1,
                direction: 'vertical',
                rotZ: 1.8,
                scaleAmount: 18,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.38,
                decayCurve: 'expo'
            }
        },
        {
            id: 'amv-twitch-pulse',
            name: 'Twitch Pulse',
            category: 'AMV',
            chips: ['TWITCH', 'ZOOM'],
            params: {
                type: 'smooth',
                octaves: 1,
                frequency: 20.0,
                speed: 1.0,
                holdFps: 0,
                posX: 16,
                posY: 16,
                posZ: 0,
                direction: 'both',
                rotZ: 6.0,
                scaleAmount: 22,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.28,
                decayCurve: 'expo'
            }
        },
        {
            id: 'amv-glitch-drift',
            name: 'Glitch Drift',
            category: 'AMV',
            chips: ['POSTERIZE', '12 FPS'],
            params: {
                type: 'rough',
                octaves: 2,
                frequency: 26.0,
                speed: 1.0,
                holdFps: 12,
                posX: 38,
                posY: 24,
                posZ: 0,
                direction: 'diagonal',
                rotZ: 4.2,
                scaleAmount: 8,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.42,
                decayCurve: 'ease'
            }
        },
        {
            id: 'amv-strobe-jolt',
            name: 'Strobe Jolt',
            category: 'AMV',
            chips: ['34 HZ', 'SNAPPY'],
            params: {
                type: 'rough',
                octaves: 1,
                frequency: 34.0,
                speed: 1.0,
                holdFps: 0,
                posX: 28,
                posY: 28,
                posZ: 0,
                direction: 'both',
                rotZ: 2.2,
                scaleAmount: 12,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.22,
                decayCurve: 'expo'
            }
        },
        {
            id: 'amv-buildup-rise',
            name: 'Build Up Rise',
            category: 'AMV',
            chips: ['BUILD UP', 'RAMP'],
            params: {
                type: 'rough',
                octaves: 2,
                frequency: 16.0,
                speed: 1.0,
                holdFps: 0,
                posX: 35,
                posY: 35,
                posZ: 0,
                direction: 'both',
                rotZ: 3.5,
                scaleAmount: 10,
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'fadeIn',
                attack: 1.2
            }
        },
        {
            id: 'jugg-bounce-hit',
            name: 'Jugg Bounce Hit',
            category: 'AMV',
            chips: ['BOUNCE', 'CLASSIC'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 16.0,
                speed: 1.0,
                holdFps: 0,
                posX: 38,
                posY: 42,
                posZ: 0,
                direction: 'both',
                rotZ: 4.5,
                rotX: 0,
                rotY: 0,
                scaleAmount: 14,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.38,
                decayCurve: 'expo'
            }
        },
        {
            id: 'jugg-3d-tilt-pop',
            name: 'Jugg 3D Tilt Pop',
            category: 'AMV',
            chips: ['3D TILT', 'DEPTH'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 18.0,
                speed: 1.0,
                holdFps: 0,
                posX: 25,
                posY: 25,
                posZ: 95,
                direction: 'both',
                rotZ: 3.5,
                rotX: 8.5,
                rotY: 6.0,
                scaleAmount: 18,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.42,
                decayCurve: 'expo'
            }
        },
        {
            id: 'jugg-bass-slam',
            name: 'Jugg Bass Slam',
            category: 'AMV',
            chips: ['808 DROP', 'SLAM'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 13.0,
                speed: 1.0,
                holdFps: 0,
                posX: 14,
                posY: 80,
                posZ: 0,
                biasY: -1,
                direction: 'vertical',
                rotZ: 2.8,
                rotX: 0,
                rotY: 0,
                scaleAmount: 24,
                scaleMode: 'pulse',
                skewAmount: 3,
                skewAxis: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.52,
                decayCurve: 'expo'
            }
        },
        {
            id: 'jugg-elastic-harmonic',
            name: 'Jugg Elastic Harmonic',
            category: 'AMV',
            chips: ['SINE', 'ELASTIC'],
            params: {
                type: 'sine',
                octaves: 1,
                frequency: 20.0,
                speed: 1.0,
                holdFps: 0,
                posX: 45,
                posY: 35,
                posZ: 0,
                direction: 'both',
                rotZ: 5.5,
                rotX: 0,
                rotY: 0,
                scaleAmount: 10,
                scaleMode: 'both',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.35,
                decayCurve: 'ease'
            }
        },
        {
            id: 'jugg-slant-skew',
            name: 'Jugg Slant Skew',
            category: 'AMV',
            chips: ['SKEW', 'SLANT'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 19.0,
                speed: 1.0,
                holdFps: 0,
                posX: 50,
                posY: 30,
                posZ: 0,
                direction: 'diagonal',
                rotZ: 3.8,
                rotX: 0,
                rotY: 0,
                scaleAmount: 12,
                scaleMode: 'pulse',
                skewAmount: 9.0,
                skewAxis: 45,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.36,
                decayCurve: 'expo'
            }
        },
        {
            id: 'jugg-twitch-rebound',
            name: 'Jugg Twitch Rebound',
            category: 'AMV',
            chips: ['FAST BPM', 'TWITCH'],
            params: {
                type: 'rough',
                octaves: 2,
                frequency: 24.0,
                speed: 1.0,
                holdFps: 0,
                posX: 32,
                posY: 32,
                posZ: 0,
                direction: 'both',
                rotZ: 6.5,
                rotX: 0,
                rotY: 0,
                scaleAmount: 16,
                scaleMode: 'pulse',
                skewAmount: 5,
                skewAxis: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.26,
                decayCurve: 'expo'
            }
        },
        {
            id: 'jugg-whip-rebound',
            name: 'Jugg Whip Rebound',
            category: 'AMV',
            chips: ['X-WHIP', 'REBOUND'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 15.0,
                speed: 1.0,
                holdFps: 0,
                posX: 95,
                posY: 12,
                posZ: 0,
                direction: 'horizontal',
                rotZ: 4.0,
                rotX: 0,
                rotY: 0,
                scaleAmount: 8,
                scaleMode: 'pulse',
                skewAmount: 7.0,
                skewAxis: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.40,
                decayCurve: 'ease'
            }
        },
        {
            id: 'jugg-z-punch-pop',
            name: 'Jugg Z-Punch Pop',
            category: 'AMV',
            chips: ['ZOOM IN', 'Z-PUNCH'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 17.0,
                speed: 1.0,
                holdFps: 0,
                posX: 12,
                posY: 12,
                posZ: 140,
                direction: 'both',
                rotZ: 1.5,
                rotX: 4.0,
                rotY: 4.0,
                scaleAmount: 28,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.34,
                decayCurve: 'expo'
            }
        },
        {
            id: 'jugg-float-rebound',
            name: 'Jugg Float Rebound',
            category: 'AMV',
            chips: ['FLOAT', 'EASED'],
            params: {
                type: 'smooth',
                octaves: 1,
                frequency: 11.0,
                speed: 1.0,
                holdFps: 0,
                posX: 30,
                posY: 36,
                posZ: 0,
                direction: 'both',
                rotZ: 3.2,
                rotX: 0,
                rotY: 0,
                scaleAmount: 10,
                scaleMode: 'both',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.58,
                decayCurve: 'ease'
            }
        },
        {
            id: 'jugg-rotational-snap',
            name: 'Jugg Rotational Snap',
            category: 'AMV',
            chips: ['SPIN', 'SNAP'],
            params: {
                type: 'impact',
                octaves: 1,
                frequency: 17.5,
                speed: 1.0,
                holdFps: 0,
                posX: 28,
                posY: 28,
                posZ: 0,
                direction: 'angle',
                angle: 35,
                rotZ: 9.5,
                rotX: 0,
                rotY: 0,
                scaleAmount: 14,
                scaleMode: 'pulse',
                skewAmount: 4,
                skewAxis: 35,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'impact',
                decay: 0.36,
                decayCurve: 'expo'
            }
        },
        {
            id: 'scribble-boil',
            name: 'Scribble Boil',
            category: 'COLLAGE',
            chips: ['10 FPS', 'TURBULENCE'],
            params: {
                type: 'rough',
                octaves: 2,
                frequency: 12.0,
                speed: 1.0,
                holdFps: 10,
                turbulentBoil: true,
                boilAmount: 15,
                boilSize: 20,
                posX: 3.5,
                posY: 3.5,
                posZ: 0,
                direction: 'both',
                rotZ: 0.9,
                scaleAmount: 1.5,
                scaleMode: 'both',
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'stop-motion-cutout',
            name: 'Stop-Motion Cutout',
            category: 'COLLAGE',
            chips: ['6 FPS', 'SNAP ROTATE'],
            params: {
                type: 'stepSnap',
                octaves: 1,
                frequency: 6.0,
                speed: 1.0,
                holdFps: 6,
                turbulentBoil: false,
                posX: 10,
                posY: 10,
                posZ: 0,
                direction: 'both',
                rotZ: 3.5,
                scaleAmount: 2.0,
                scaleMode: 'both',
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'handheld-youth-cam',
            name: 'Handheld Youth Cam',
            category: 'CINEMATIC',
            chips: ['HYBRID', 'ZOOM SNAP'],
            params: {
                type: 'smooth',
                octaves: 2,
                frequency: 1.8,
                speed: 1.0,
                holdFps: 0,
                turbulentBoil: false,
                posX: 22,
                posY: 18,
                posZ: 0,
                direction: 'both',
                rotZ: 1.6,
                scaleAmount: 14,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'hybridMarker',
                decay: 0.35,
                decayCurve: 'expo'
            }
        },
        {
            id: 'subtle-breathing',
            name: 'Subtle Breathing',
            category: 'SUBTLE',
            chips: ['ORGANIC', 'DRIFT'],
            params: {
                type: 'smooth',
                octaves: 2,
                frequency: 0.8,
                speed: 0.9,
                holdFps: 0,
                turbulentBoil: false,
                posX: 6,
                posY: 8,
                posZ: 0,
                direction: 'both',
                rotZ: 0.4,
                scaleAmount: 1.2,
                scaleMode: 'both',
                skewAmount: 0,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        },
        {
            id: 'crash-zoom-hit',
            name: 'Crash Zoom Hit',
            category: 'IMPACT',
            chips: ['PUNCH', 'Z-SCALE'],
            params: {
                type: 'directional',
                octaves: 3,
                frequency: 14.0,
                speed: 1.4,
                holdFps: 0,
                turbulentBoil: false,
                posX: 35,
                posY: 22,
                posZ: 0,
                direction: 'both',
                rotZ: 3.2,
                scaleAmount: 24,
                scaleMode: 'pulse',
                skewAmount: 0,
                opacityFlicker: 0,
                trigger: 'markers',
                envelopeMode: 'markerDecay',
                decay: 0.28,
                decayCurve: 'expo'
            }
        },
        {
            id: 'collage-stopmo',
            name: 'Zine Stutter',
            category: 'COLLAGE',
            chips: ['8 FPS', 'PAPER'],
            params: {
                type: 'stepSnap',
                octaves: 1,
                frequency: 8.0,
                speed: 1.0,
                holdFps: 8,
                turbulentBoil: true,
                posX: 16,
                posY: 14,
                posZ: 0,
                direction: 'both',
                rotZ: 4.5,
                scaleAmount: 3.5,
                scaleMode: 'both',
                skewAmount: 2,
                opacityFlicker: 0,
                envelopeMode: 'constant'
            }
        }
    ];

    const STORAGE_KEY = 'arkagraph_shake_custom_presets';
    const FAV_STORAGE_KEY = 'arkagraph_shake_favorites';

    function getUserPresets() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    function saveUserPreset(preset) {
        try {
            const list = getUserPresets();
            const idx = list.findIndex(function(p) { return p.id === preset.id; });
            if (idx >= 0) {
                list[idx] = preset;
            } else {
                list.unshift(preset);
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
            return true;
        } catch (e) {
            return false;
        }
    }

    function getFavorites() {
        try {
            const raw = localStorage.getItem(FAV_STORAGE_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    function isFavorite(id) {
        if (!id) return false;
        const favs = getFavorites();
        return favs.indexOf(id) !== -1;
    }

    function toggleFavorite(id) {
        try {
            let favs = getFavorites();
            const idx = favs.indexOf(id);
            let isFav = false;
            if (idx !== -1) {
                favs.splice(idx, 1);
                isFav = false;
            } else {
                favs.push(id);
                isFav = true;
            }
            localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favs));
            return isFav;
        } catch (e) {
            return false;
        }
    }

    function deleteUserPreset(id) {
        try {
            const list = getUserPresets().filter(function(p) { return p.id !== id; });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
            const favs = getFavorites().filter(function(fId) { return fId !== id; });
            localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favs));
            return true;
        } catch (e) {
            return false;
        }
    }

    const shakePresetsApi = {
        DEFAULTS: SHAKE_DEFAULT_PRESETS,
        getUserPresets: getUserPresets,
        saveUserPreset: saveUserPreset,
        deleteUserPreset: deleteUserPreset,
        getFavorites: getFavorites,
        isFavorite: isFavorite,
        toggleFavorite: toggleFavorite,
        getAll: function () {
            const defaults = JSON.parse(JSON.stringify(SHAKE_DEFAULT_PRESETS));
            const user = getUserPresets();
            return user.concat(defaults);
        },
        getById: function (id) {
            const all = shakePresetsApi.getAll();
            return all.find(function (p) {
                return p.id === id;
            }) || null;
        }
    };

    root.ArkaGraphShakePresets = shakePresetsApi;
    if (root.AG) {
        root.AG.shakePresets = shakePresetsApi;
    }
})(window);

