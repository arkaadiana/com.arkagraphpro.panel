(function () {
    'use strict';

    window.FXCUT_PRESETS = [
        // ═══════════════════════════════════════════════════════════════════
        // SUB-TAB 1: BRUSH DOODLE & LINES (Category: 'doodle')
        // ═══════════════════════════════════════════════════════════════════
        {
            id: 'streetCrown',
            category: 'doodle',
            title: 'Crown Brush Stroke',
            desc: 'Hand-painted 3-peak street crown above layer with organic brush grit + Trim Paths draw-on.',
            tag: 'BRUSH | CROWN',
            color1Label: 'CROWN',
            defaultColor: '#F5C82E',
            color2Label: 'BASE',
            defaultColor2: '#FFFFFF',
            defaultBoilFps: 10,
            defaultDurationFrames: 10,
            buttonLabel: 'SPAWN CROWN BRUSH'
        },
        {
            id: 'scribbleArrow',
            category: 'doodle',
            title: 'Arrow Brush Stroke',
            desc: '2-stroke tapered hand-painted brush arrow (curved shaft + wing head) pointing at layer.',
            tag: 'BRUSH | ARROW',
            color1Label: 'SHAFT',
            defaultColor: '#F5C82E',
            color2Label: 'HEAD',
            defaultColor2: '#FFFFFF',
            defaultBoilFps: 10,
            defaultDurationFrames: 12,
            buttonLabel: 'SPAWN ARROW BRUSH'
        },
        {
            id: 'emphasisRays',
            category: 'doodle',
            title: 'Burst Slash Brush',
            desc: '3 separate tapered paint-brush burst slashes radiating from top-right corner of layer.',
            tag: 'BRUSH | BURST RAYS',
            color1Label: 'RAYS',
            defaultColor: '#F5C82E',
            color2Label: 'CENTER',
            defaultColor2: '#FFFFFF',
            defaultBoilFps: 10,
            defaultDurationFrames: 8,
            buttonLabel: 'SPAWN BURST RAYS'
        },
        {
            id: 'crossPlusMarks',
            category: 'doodle',
            title: 'X & Plus Brush Marks',
            desc: '4 separate tapered paint-brush ✕ and ＋ corner strokes framing the selected layer.',
            tag: 'BRUSH | X / PLUS',
            color1Label: 'X MARK',
            defaultColor: '#FFFFFF',
            color2Label: '+ MARK',
            defaultColor2: '#F5C82E',
            defaultBoilFps: 10,
            defaultDurationFrames: 9,
            buttonLabel: 'SPAWN X & PLUS MARKS'
        },
        {
            id: 'scribbleUnderlineDraw',
            category: 'doodle',
            title: 'Underline Brush Sweep',
            desc: '2-pass tapered dry-brush underline sweep auto-sized to layer width via sourceRectAtTime.',
            tag: 'BRUSH | UNDERLINE',
            color1Label: 'UPPER',
            defaultColor: '#F5C82E',
            color2Label: 'LOWER',
            defaultColor2: '#FFFFFF',
            defaultBoilFps: 10,
            defaultDurationFrames: 10,
            buttonLabel: 'SPAWN UNDERLINE BRUSH'
        },
        {
            id: 'connectingLines',
            category: 'doodle',
            title: 'Dotted Brush Link',
            desc: 'Select 2 layers to link dynamically with a dashed brush arc + endpoint dots via toComp().',
            tag: 'BRUSH | 2-LAYER LINK',
            color1Label: 'LINE',
            defaultColor: '#F5C82E',
            color2Label: 'DOTS',
            defaultColor2: '#FFFFFF',
            defaultBoilFps: 10,
            defaultDurationFrames: 14,
            buttonLabel: 'LINK SELECTED LAYERS'
        },
        {
            id: 'haloCircle',
            category: 'doodle',
            title: 'Halo Oval Brush',
            desc: 'Double-pass hand-drawn brush oval loop framing the selected layer with Trim Paths draw-on.',
            tag: 'BRUSH | HALO LOOP',
            color1Label: 'PRIMARY',
            defaultColor: '#F5C82E',
            color2Label: 'ACCENT',
            defaultColor2: '#FFFFFF',
            defaultBoilFps: 10,
            defaultDurationFrames: 10,
            buttonLabel: 'SPAWN HALO BRUSH'
        },

        // ═══════════════════════════════════════════════════════════════════
        // SUB-TAB 2: CUTOUT & PAPER (Category: 'cutout')
        // ═══════════════════════════════════════════════════════════════════
        {
            id: 'tornPhotoCollage',
            category: 'cutout',
            title: 'Torn Collage Scrapbook',
            desc: 'Wraps media layers with realistic jagged ripped-paper border + organic torn edge matte + drop shadow stacking.',
            tag: 'CUTOUT | TORN COLLAGE',
            color1Label: 'PAPER',
            defaultColor: '#F5F2EB',
            color2Label: 'SHADOW',
            defaultColor2: '#121316',
            defaultBoilFps: 8,
            defaultDurationFrames: 10,
            buttonLabel: 'WRAP TORN COLLAGE'
        },
        {
            id: 'autoPaperBackplate',
            category: 'cutout',
            title: 'Torn Paper Backplate',
            desc: 'Dynamic torn paper block + dashed stitch border behind layer with 8 FPS Stop-Motion boil.',
            tag: 'CUTOUT | PAPER',
            color1Label: 'PAPER',
            defaultColor: '#161618',
            color2Label: 'STITCH',
            defaultColor2: '#F5C82E',
            defaultBoilFps: 8,
            defaultDurationFrames: 10,
            buttonLabel: 'CREATE PAPER BACKPLATE'
        },
        {
            id: 'photoCutoutBorder',
            category: 'cutout',
            title: 'Polaroid Cutout Frame',
            desc: 'Polaroid torn paper outer border + dark inner cutout matte behind photo, footage, or text.',
            tag: 'CUTOUT | FRAME',
            color1Label: 'FRAME',
            defaultColor: '#F4F1EA',
            color2Label: 'MATTE',
            defaultColor2: '#1C1D22',
            defaultBoilFps: 8,
            defaultDurationFrames: 10,
            buttonLabel: 'CREATE CUTOUT FRAME'
        },
        {
            id: 'maskingTape',
            category: 'cutout',
            title: 'Taped Cutout Card',
            desc: 'Cutout card backplate behind layer + 2 diagonal masking tape strips pinning top-left & bottom-right.',
            tag: 'CUTOUT | TAPE + BOX',
            color1Label: 'TAPE',
            defaultColor: '#E5D8B8',
            color2Label: 'BOX',
            defaultColor2: '#1E2026',
            defaultBoilFps: 8,
            defaultDurationFrames: 10,
            buttonLabel: 'CREATE TAPED CUTOUT'
        },
        {
            id: 'ransomWordHighlight',
            category: 'cutout',
            title: 'Ransom Cutout Strip',
            desc: 'Tilted (-2.2°) high-contrast street highlight strip + outline border behind selected layer.',
            tag: 'CUTOUT | RANSOM',
            color1Label: 'STRIP',
            defaultColor: '#F5C82E',
            color2Label: 'BORDER',
            defaultColor2: '#0D0E11',
            defaultBoilFps: 8,
            defaultDurationFrames: 10,
            buttonLabel: 'CREATE RANSOM STRIP'
        },
        {
            id: 'cloneEchoRepeat',
            category: 'cutout',
            title: 'Clone Echo Cutout',
            desc: 'Spawns 4 brutalist stroke-only echo clones behind layer with alternating colors & beat offset.',
            tag: 'CUTOUT | 4X ECHO',
            color1Label: 'ECHO 1',
            defaultColor: '#F5C82E',
            color2Label: 'ECHO 2',
            defaultColor2: '#FFFFFF',
            defaultBoilFps: 0,
            defaultDurationFrames: 10,
            buttonLabel: 'SPAWN CLONE ECHO'
        },
        {
            id: 'stampFrameCutout',
            category: 'cutout',
            title: 'Postage Stamp Cutout',
            desc: 'Perforated postage-stamp paper cutout with dashed ink tooth border and 8 FPS boil.',
            tag: 'CUTOUT | STAMP',
            color1Label: 'PAPER',
            defaultColor: '#F5F2EB',
            color2Label: 'INK',
            defaultColor2: '#1C1D22',
            defaultBoilFps: 8,
            defaultDurationFrames: 10,
            buttonLabel: 'CREATE STAMP CUTOUT'
        },

        // ═══════════════════════════════════════════════════════════════════
        // SUB-TAB 3: TRANSITION & GRIT (Category: 'transition')
        // ═══════════════════════════════════════════════════════════════════
        {
            id: 'flashScalePunch',
            category: 'transition',
            title: 'Flash + Scale Cut',
            desc: 'Playhead Adjustment Layer with Exposure Flash burst + Transform Scale 100%→122%→100% & Mirror Tile.',
            tag: 'TRANSITION | FLASH',
            defaultBoilFps: 0,
            defaultDurationFrames: 8,
            buttonLabel: 'DROP FLASH + SCALE CUT'
        },
        {
            id: 'zoomBurstCut',
            category: 'transition',
            title: 'Zoom Burst Cut',
            desc: 'Playhead Adjustment Layer with 138% Crash Zoom + rotation kick + Radial Zoom Blur & Mirror Tile.',
            tag: 'TRANSITION | ZOOM',
            defaultBoilFps: 0,
            defaultDurationFrames: 10,
            buttonLabel: 'DROP ZOOM BURST CUT'
        },
        {
            id: 'whipSlashCut',
            category: 'transition',
            title: 'Whip Pan Slash (H)',
            desc: 'Playhead Adjustment Layer with Seamless Motion Tile mirror + horizontal Whip Pan + Directional Blur.',
            tag: 'TRANSITION | WHIP X',
            defaultBoilFps: 0,
            defaultDurationFrames: 8,
            buttonLabel: 'DROP WHIP PAN (H)'
        },
        {
            id: 'whipVerticalCut',
            category: 'transition',
            title: 'Whip Pull Cut (V)',
            desc: 'Playhead Adjustment Layer with Seamless Motion Tile mirror + vertical Whip Pull + Vertical Blur.',
            tag: 'TRANSITION | WHIP Y',
            defaultBoilFps: 0,
            defaultDurationFrames: 8,
            buttonLabel: 'DROP WHIP PULL (V)'
        },
        {
            id: 'glitchTearCut',
            category: 'transition',
            title: 'Glitch Block Tear',
            desc: 'Playhead Adjustment Layer with Horizontal Square-Wave Block Slices + RGB Channel Split + 12 FPS Tear.',
            tag: 'TRANSITION | GLITCH',
            defaultBoilFps: 12,
            defaultDurationFrames: 8,
            buttonLabel: 'DROP GLITCH TEAR CUT'
        },
        {
            id: 'shakeImpactCut',
            category: 'transition',
            title: 'Shake Impact Cut',
            desc: 'Playhead Adjustment Layer with heavy camera quake impact + 122% bass thump + Motion Tile mirror.',
            tag: 'TRANSITION | IMPACT',
            defaultBoilFps: 0,
            defaultDurationFrames: 10,
            buttonLabel: 'DROP SHAKE IMPACT CUT'
        },
        {
            id: 'lightFlareSweep',
            category: 'transition',
            title: 'Light Flare Sweep',
            desc: 'Spawns animated diagonal Light-Leak Sweep (Screen blend) + Exposure burn across the cut point.',
            tag: 'TRANSITION | FLARE',
            color1Label: 'FLARE',
            defaultColor: '#F5C82E',
            color2Label: 'GLOW',
            defaultColor2: '#FB7185',
            defaultBoilFps: 0,
            defaultDurationFrames: 12,
            buttonLabel: 'DROP LIGHT FLARE CUT'
        },
        {
            id: 'spinSlashCut',
            category: 'transition',
            title: 'Spin Vortex Cut',
            desc: 'Playhead Adjustment Layer with Seamless Motion Tile mirror + 22° whip spin + Radial Spin Blur.',
            tag: 'TRANSITION | SPIN',
            defaultBoilFps: 0,
            defaultDurationFrames: 10,
            buttonLabel: 'DROP SPIN VORTEX CUT'
        },
        {
            id: 'shutterStrobeCut',
            category: 'transition',
            title: 'Shutter Strobe Cut',
            desc: 'Playhead Adjustment Layer with 24 FPS rhythmic paparazzi strobe flash + contrast snap + frame jump.',
            tag: 'TRANSITION | STROBE',
            defaultBoilFps: 12,
            defaultDurationFrames: 8,
            buttonLabel: 'DROP SHUTTER STROBE'
        },
        {
            id: 'chromaticRgbCut',
            category: 'transition',
            title: 'RGB Prism Split',
            desc: 'Playhead Adjustment Layer with chromatic Red/Blue channel split + radial scale snap + mirror guard.',
            tag: 'TRANSITION | PRISM',
            defaultBoilFps: 0,
            defaultDurationFrames: 10,
            buttonLabel: 'DROP RGB PRISM CUT'
        },
        {
            id: 'zineMasterLook',
            category: 'transition',
            title: '12 FPS Zine Master',
            desc: 'Creates top-of-comp Adjustment Layer with Posterize Time (FPS) + 7.5% Youth Film Grain + Frame Grit.',
            tag: 'MASTER | ZINE LOOK',
            defaultBoilFps: 12,
            defaultDurationFrames: 12,
            buttonLabel: 'SPAWN ZINE MASTER LOOK'
        }
    ];
})();
