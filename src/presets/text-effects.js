(function () {
    'use strict';
    window.TEXT_EFFECTS = {
        elasticTwist: {
            id: 'elasticTwist',
            name: 'Elastic Twist',
            category: 'distort',
            hint: 'Dynamic distortional text twist',
            ffxFile: 'ElasticTwist.ffx'
        },
        glassBreak: {
            id: 'glassBreak',
            name: 'Glass Break',
            category: 'impact',
            hint: 'Shattered glass effect',
            ffxFile: 'GlassBreak.ffx'
        },
        autoSync: {
            id: 'autoSync',
            name: 'Auto Sync',
            category: 'audio',
            hint: 'Rhythmic scaling sync audio amplitude',
            ffxFile: 'AutoSync.ffx'
        },
        glitchBend: {
            id: 'glitchBend',
            name: 'Glitch Bend',
            category: 'glitch',
            hint: 'Distorted text bending effect',
            ffxFile: 'GlitchBend.ffx'
        },
        shortCircuit: {
            id: 'shortCircuit',
            name: 'Short Circuit',
            category: 'glitch',
            hint: 'Auto-flickering electrical effect',
            ffxFile: 'ShortCircuit.ffx'
        },
        dataCorrupt: {
            id: 'dataCorrupt',
            name: 'Data Corrupt',
            category: 'glitch',
            hint: 'Holographic RGB text distortion',
            ffxFile: 'DataCorrupt.ffx'
        },
        majesticBurn: {
            id: 'majesticBurn',
            name: 'Majestic Burn',
            category: 'distort',
            hint: 'Intense fiery edge distortion',
            ffxFile: 'MajesticBurn.ffx'
        },
        autoPaperBackplate: {
            id: 'autoPaperBackplate',
            name: 'Auto-Paper Backplate',
            category: 'collage',
            isGenerator: true,
            badge: 'GEN',
            hint: 'Torn-paper zine backplate behind text (sourceRect + Roughen)'
        },
        scribbleUnderlineDraw: {
            id: 'scribbleUnderlineDraw',
            name: 'Scribble Underline Draw',
            category: 'collage',
            isGenerator: true,
            badge: 'GEN',
            hint: 'Hand-drawn brush underline with Trim Paths 0→100%'
        },
        cloneEchoRepeat: {
            id: 'cloneEchoRepeat',
            name: 'Clone Echo Repeat',
            category: 'collage',
            isGenerator: true,
            badge: 'GEN',
            hint: 'Brutalist stroke-only echo clones synced to beat/time'
        }
    };
})();
