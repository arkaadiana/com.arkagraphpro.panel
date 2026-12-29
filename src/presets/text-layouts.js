(function () {
    'use strict';

    window.TEXT_LAYOUTS = {
        // ═══════════════════════════════════════════════════════════════════
        // 1. PERIMETER & CAMERA VIEWFINDER (POJOK 6 TITIK & CINEMATIC FRAMING)
        // ═══════════════════════════════════════════════════════════════════
        perimeterFrame6: {
            id: 'perimeterFrame6',
            name: '6-Point Viewfinder',
            category: 'archive',
            hint: 'Text pinned to all 6 perimeter points: Top L/C/R & Bottom L/C/R',
            defaultMood: 'mono',
            elements: [
                {
                    layerName: 'TXT_Top_Left_Rec',
                    defaultText: '● REC [00:04:22]',
                    baseFontSize: 16,
                    fontMood: 'mono',
                    tracking: 100,
                    color: [1, 0.25, 0.25],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.08,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.06, posY_pct: 0.07, baseFontSize: 14 },
                    square: { posX_pct: 0.08, posY_pct: 0.08, baseFontSize: 15 }
                },
                {
                    layerName: 'TXT_Top_Center_Res',
                    defaultText: 'RAW 4K // 24FPS',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 120,
                    color: [0.85, 0.85, 0.85],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.50, posY_pct: 0.07, baseFontSize: 13 },
                    square: { posX_pct: 0.50, posY_pct: 0.08, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Top_Right_Exif',
                    defaultText: 'ISO 800 • F/2.8',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 100,
                    color: [0.85, 0.85, 0.85],
                    justification: 'RIGHT',
                    alignY: 'TOP',
                    posX_pct: 0.92,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.94, posY_pct: 0.07, baseFontSize: 13 },
                    square: { posX_pct: 0.92, posY_pct: 0.08, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Bottom_Left_Geo',
                    defaultText: '35.6764° N, 139.6500° E',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 80,
                    color: [0.70, 0.70, 0.70],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.08,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.06, posY_pct: 0.93, baseFontSize: 13 },
                    square: { posX_pct: 0.08, posY_pct: 0.92, baseFontSize: 13 }
                },
                {
                    layerName: 'TXT_Bottom_Center_Frame',
                    defaultText: 'FRAME 0824 / 2025',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 140,
                    color: [0.70, 0.70, 0.70],
                    justification: 'CENTER',
                    alignY: 'BOTTOM',
                    posX_pct: 0.50,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.50, posY_pct: 0.93, baseFontSize: 13 },
                    square: { posX_pct: 0.50, posY_pct: 0.92, baseFontSize: 13 }
                },
                {
                    layerName: 'TXT_Bottom_Right_Audio',
                    defaultText: 'AUDIO -12dB [LR]',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 80,
                    color: [0.70, 0.70, 0.70],
                    justification: 'RIGHT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.92,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.94, posY_pct: 0.93, baseFontSize: 13 },
                    square: { posX_pct: 0.92, posY_pct: 0.92, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Top_Separator',
                    matchWidth: false,
                    fixedWidth: 120,
                    thickness: 1,
                    color: [1, 1, 1],
                    opacity: 30,
                    posX_pct: 0.50,
                    posY_pct: 0.11
                }
            ]
        },

        perimeterSlate: {
            id: 'perimeterSlate',
            name: 'Cinema Production Slate',
            category: 'archive',
            hint: 'Film slate layout with director, scene, LUT and date perimeter stamps',
            defaultMood: 'mono',
            elements: [
                {
                    layerName: 'TXT_Top_Left_Date',
                    defaultText: 'DATE: 2025.10.19',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 100,
                    color: [0.85, 0.85, 0.85],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.08,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.06, posY_pct: 0.07, baseFontSize: 13 }
                },
                {
                    layerName: 'TXT_Top_Center_Scene',
                    defaultText: 'SCENE 04 • TAKE 02',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 140,
                    color: [1, 1, 1],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.50, posY_pct: 0.07, baseFontSize: 13 }
                },
                {
                    layerName: 'TXT_Top_Right_Lut',
                    defaultText: 'LUT: KODAK 2383',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 100,
                    color: [0.85, 0.85, 0.85],
                    justification: 'RIGHT',
                    alignY: 'TOP',
                    posX_pct: 0.92,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.94, posY_pct: 0.07, baseFontSize: 13 }
                },
                {
                    layerName: 'TXT_Bottom_Left_Dir',
                    defaultText: 'DIRECTOR: ARKA',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 100,
                    color: [0.70, 0.70, 0.70],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.08,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.06, posY_pct: 0.93, baseFontSize: 12 }
                },
                {
                    layerName: 'TXT_Bottom_Center_Temp',
                    defaultText: '4000K • SHUTTER 180°',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 120,
                    color: [0.70, 0.70, 0.70],
                    justification: 'CENTER',
                    alignY: 'BOTTOM',
                    posX_pct: 0.50,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.50, posY_pct: 0.93, baseFontSize: 12 }
                },
                {
                    layerName: 'TXT_Bottom_Right_Roll',
                    defaultText: 'ROLL A // CARD 01',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 100,
                    color: [0.70, 0.70, 0.70],
                    justification: 'RIGHT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.92,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.94, posY_pct: 0.93, baseFontSize: 12 }
                }
            ]
        },

        perimeterHeroStory: {
            id: 'perimeterHeroStory',
            name: 'Perimeter + Story Hero',
            category: 'editorial',
            hint: 'Corner perimeter labels framing an expressive center serif title',
            defaultMood: 'serif',
            elements: [
                {
                    layerName: 'TXT_Corner_TL',
                    defaultText: 'STORY // 01',
                    baseFontSize: 16,
                    fontMood: 'sans',
                    tracking: 120,
                    color: [0.75, 0.75, 0.75],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.08,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.06, posY_pct: 0.07, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Corner_TR',
                    defaultText: '24.10.25',
                    baseFontSize: 16,
                    fontMood: 'sans',
                    tracking: 120,
                    color: [0.75, 0.75, 0.75],
                    justification: 'RIGHT',
                    alignY: 'TOP',
                    posX_pct: 0.92,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.94, posY_pct: 0.07, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Hero_Center',
                    defaultText: 'quiet\nhours.',
                    baseFontSize: 92,
                    fontMood: 'serif',
                    tracking: -25,
                    color: [1, 1, 1],
                    justification: 'CENTER',
                    alignY: 'CENTER',
                    posX_pct: 0.50,
                    posY_pct: 0.48,
                    landscape: { posX_pct: 0.50, posY_pct: 0.48, baseFontSize: 76 }
                },
                {
                    layerName: 'TXT_Corner_BL',
                    defaultText: 'soundtrack of silence',
                    baseFontSize: 15,
                    fontMood: 'serif',
                    tracking: 50,
                    color: [0.70, 0.70, 0.70],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.08,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.06, posY_pct: 0.93, baseFontSize: 13 }
                },
                {
                    layerName: 'TXT_Corner_BR',
                    defaultText: '[SWIPE UP]',
                    baseFontSize: 14,
                    fontMood: 'sans',
                    tracking: 140,
                    color: [0.70, 0.70, 0.70],
                    justification: 'RIGHT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.92,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.94, posY_pct: 0.93, baseFontSize: 12 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Hero_Underline',
                    targetLayer: 'TXT_Hero_Center',
                    matchWidth: false,
                    fixedWidth: 80,
                    thickness: 1.5,
                    color: [1, 1, 1],
                    opacity: 60,
                    offsetX: 0,
                    offsetY: 20
                }
            ]
        },

        // ═══════════════════════════════════════════════════════════════════
        // 2. EDITORIAL & ARCHIVE DUMP (INSTAGRAM STORIES / REELS / TIKTOK)
        // ═══════════════════════════════════════════════════════════════════
        story31Archive: {
            id: 'story31Archive',
            name: 'Story 31 Moment Dump',
            category: 'archive',
            hint: 'Authentic IG archive dump: top-left date badge, serif title & camera EXIF',
            defaultMood: 'serif',
            elements: [
                {
                    layerName: 'TXT_Date_Badge',
                    defaultText: '31 / 07',
                    baseFontSize: 46,
                    fontMood: 'sans',
                    tracking: 120,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.14,
                    landscape: { posX_pct: 0.08, posY_pct: 0.16, baseFontSize: 38 },
                    square: { posX_pct: 0.10, posY_pct: 0.14, baseFontSize: 40 }
                },
                {
                    layerName: 'TXT_Hero_Title',
                    defaultText: 'moment\ndump.',
                    baseFontSize: 92,
                    fontMood: 'serif',
                    tracking: -25,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.36,
                    landscape: { posX_pct: 0.08, posY_pct: 0.40, baseFontSize: 74 },
                    square: { posX_pct: 0.10, posY_pct: 0.36, baseFontSize: 80 }
                },
                {
                    layerName: 'TXT_Sub_Quote',
                    defaultText: 'capturing little fragments\nof our quiet days together.',
                    baseFontSize: 23,
                    fontMood: 'sans',
                    tracking: 35,
                    color: [0.85, 0.85, 0.85],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.54,
                    landscape: { posX_pct: 0.08, posY_pct: 0.64, baseFontSize: 19 },
                    square: { posX_pct: 0.10, posY_pct: 0.54, baseFontSize: 20 }
                },
                {
                    layerName: 'TXT_Camera_Exif',
                    defaultText: 'IMG_2025_RAW • 24MM F/1.8 • 1/250S',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 130,
                    color: [0.65, 0.65, 0.65],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.10,
                    posY_pct: 0.88,
                    landscape: { posX_pct: 0.08, posY_pct: 0.88, baseFontSize: 13 },
                    square: { posX_pct: 0.10, posY_pct: 0.88, baseFontSize: 14 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Date_Divider',
                    targetLayer: 'TXT_Date_Badge',
                    matchWidth: false,
                    fixedWidth: 70,
                    thickness: 2,
                    color: [1, 1, 1],
                    opacity: 75,
                    offsetX: 0,
                    offsetY: 14
                }
            ]
        },

        peopleComeGo: {
            id: 'peopleComeGo',
            name: 'People Come & Go',
            category: 'editorial',
            hint: 'Japanese bilingual aesthetic: top archive tag, Didot title & timecode',
            defaultMood: 'serif',
            elements: [
                {
                    layerName: 'TXT_Top_Tag',
                    defaultText: 'ARCHIVE // 2025',
                    baseFontSize: 17,
                    fontMood: 'sans',
                    tracking: 180,
                    color: [0.75, 0.75, 0.75],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.16,
                    landscape: { posX_pct: 0.50, posY_pct: 0.14, baseFontSize: 15 }
                },
                {
                    layerName: 'TXT_Hero_Title',
                    defaultText: 'people come\nand go.',
                    baseFontSize: 92,
                    fontMood: 'serif',
                    tracking: -15,
                    color: [1, 1, 1],
                    justification: 'CENTER',
                    alignY: 'CENTER',
                    posX_pct: 0.50,
                    posY_pct: 0.38,
                    landscape: { posX_pct: 0.50, posY_pct: 0.38, baseFontSize: 76 }
                },
                {
                    layerName: 'TXT_Kana_Badge',
                    defaultText: '出会いと別れ • 旅路',
                    baseFontSize: 19,
                    fontMood: 'sans',
                    tracking: 120,
                    color: [0.90, 0.90, 0.90],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.50,
                    landscape: { posX_pct: 0.50, posY_pct: 0.54, baseFontSize: 16 }
                },
                {
                    layerName: 'TXT_Sub_Quote',
                    defaultText: 'Life is like a train journey:\nevery station has its own goodbye.',
                    baseFontSize: 22,
                    fontMood: 'serif',
                    tracking: 35,
                    color: [0.80, 0.80, 0.80],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.62,
                    landscape: { posX_pct: 0.50, posY_pct: 0.68, baseFontSize: 18 }
                },
                {
                    layerName: 'TXT_Time_Stamp',
                    defaultText: '00:24:18 • SHUTTER 180°',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 140,
                    color: [0.60, 0.60, 0.60],
                    justification: 'CENTER',
                    alignY: 'BOTTOM',
                    posX_pct: 0.50,
                    posY_pct: 0.86,
                    landscape: { posX_pct: 0.50, posY_pct: 0.88, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Center_Divider',
                    targetLayer: 'TXT_Kana_Badge',
                    matchWidth: false,
                    fixedWidth: 60,
                    thickness: 1.5,
                    color: [1, 1, 1],
                    opacity: 50,
                    offsetX: 0,
                    offsetY: 20
                }
            ]
        },

        gwenchanaDays: {
            id: 'gwenchanaDays',
            name: 'Gwenchana Stories',
            category: 'editorial',
            hint: 'Gentle aesthetic typography with timestamp header & subtle Korean tag',
            defaultMood: 'serif',
            elements: [
                {
                    layerName: 'TXT_Time_Header',
                    defaultText: '12:00 AM • SOUND ON',
                    baseFontSize: 17,
                    fontMood: 'sans',
                    tracking: 160,
                    color: [0.70, 0.70, 0.70],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.16,
                    landscape: { posX_pct: 0.50, posY_pct: 0.14, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Hero_Title',
                    defaultText: 'gwenchana,\neverything is fine.',
                    baseFontSize: 82,
                    fontMood: 'serif',
                    tracking: -10,
                    color: [1, 1, 1],
                    justification: 'CENTER',
                    alignY: 'CENTER',
                    posX_pct: 0.50,
                    posY_pct: 0.38,
                    landscape: { posX_pct: 0.50, posY_pct: 0.38, baseFontSize: 68 }
                },
                {
                    layerName: 'TXT_Gentle_Quote',
                    defaultText: 'Take a deep breath and give yourself grace.\nThe sun will find you again tomorrow.',
                    baseFontSize: 22,
                    fontMood: 'sans',
                    tracking: 35,
                    color: [0.85, 0.85, 0.85],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.56,
                    landscape: { posX_pct: 0.50, posY_pct: 0.60, baseFontSize: 18 }
                },
                {
                    layerName: 'TXT_Korean_Badge',
                    defaultText: '괜찮아 • AESTHETIC STORIES',
                    baseFontSize: 16,
                    fontMood: 'mono',
                    tracking: 140,
                    color: [0.65, 0.65, 0.65],
                    justification: 'CENTER',
                    alignY: 'BOTTOM',
                    posX_pct: 0.50,
                    posY_pct: 0.86,
                    landscape: { posX_pct: 0.50, posY_pct: 0.88, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Soft_Divider',
                    targetLayer: 'TXT_Hero_Title',
                    matchWidth: false,
                    fixedWidth: 80,
                    thickness: 1.5,
                    color: [1, 1, 1],
                    opacity: 60,
                    offsetX: 0,
                    offsetY: 22
                }
            ]
        },

        oceanSilence: {
            id: 'oceanSilence',
            name: 'Ocean Silence 01',
            category: 'minimal',
            hint: 'Minimal aesthetic with display index 01, elegant script & volume stamp',
            defaultMood: 'script',
            elements: [
                {
                    layerName: 'TXT_Index_Number',
                    defaultText: '01',
                    baseFontSize: 60,
                    fontMood: 'sans',
                    tracking: 100,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.15,
                    landscape: { posX_pct: 0.08, posY_pct: 0.18, baseFontSize: 48 }
                },
                {
                    layerName: 'TXT_Hero_Title',
                    defaultText: 'Silence\nof Blue.',
                    baseFontSize: 84,
                    fontMood: 'script',
                    tracking: -10,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.36,
                    landscape: { posX_pct: 0.08, posY_pct: 0.42, baseFontSize: 70 }
                },
                {
                    layerName: 'TXT_Quote_Body',
                    defaultText: 'The ocean carries quiet thoughts\nthat noisy words can never explain.',
                    baseFontSize: 23,
                    fontMood: 'sans',
                    tracking: 40,
                    color: [0.85, 0.85, 0.85],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.60,
                    landscape: { posX_pct: 0.08, posY_pct: 0.66, baseFontSize: 19 }
                },
                {
                    layerName: 'TXT_Volume_Stamp',
                    defaultText: 'DECEMBER ARCHIVE • VOL. 04',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 140,
                    color: [0.65, 0.65, 0.65],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.10,
                    posY_pct: 0.88,
                    landscape: { posX_pct: 0.08, posY_pct: 0.88, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Accent_Bar',
                    targetLayer: 'TXT_Hero_Title',
                    matchWidth: false,
                    fixedWidth: 90,
                    thickness: 2,
                    color: [1, 1, 1],
                    opacity: 80,
                    offsetX: 0,
                    offsetY: 20
                }
            ]
        },

        // ═══════════════════════════════════════════════════════════════════
        // 3. MAGAZINE & HIGH-FASHION COVERS
        // ═══════════════════════════════════════════════════════════════════
        vogueHeadline: {
            id: 'vogueHeadline',
            name: 'Vogue Masthead',
            category: 'magazine',
            hint: 'High-fashion editorial: top masthead, massive Bodoni & world fashion cities',
            defaultMood: 'serif',
            elements: [
                {
                    layerName: 'TXT_Brand_Header',
                    defaultText: 'THE EDITORIAL ARCHIVE',
                    baseFontSize: 18,
                    fontMood: 'sans',
                    tracking: 240,
                    color: [0.75, 0.75, 0.75],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.14,
                    landscape: { posX_pct: 0.50, posY_pct: 0.12, baseFontSize: 15 }
                },
                {
                    layerName: 'TXT_Hero_Title',
                    defaultText: 'TIMELESS.',
                    baseFontSize: 106,
                    fontMood: 'serif',
                    tracking: 50,
                    color: [1, 1, 1],
                    justification: 'CENTER',
                    alignY: 'CENTER',
                    posX_pct: 0.50,
                    posY_pct: 0.36,
                    landscape: { posX_pct: 0.50, posY_pct: 0.36, baseFontSize: 86 }
                },
                {
                    layerName: 'TXT_Subtitle_Bar',
                    defaultText: 'AUTUMN / WINTER 2025 COLLECTION',
                    baseFontSize: 18,
                    fontMood: 'sans',
                    tracking: 160,
                    color: [0.90, 0.90, 0.90],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.48,
                    landscape: { posX_pct: 0.50, posY_pct: 0.50, baseFontSize: 15 }
                },
                {
                    layerName: 'TXT_Editorial_Summary',
                    defaultText: 'A quiet study in modern luxury, subtle contrast,\nand the enduring elegance of simple forms.',
                    baseFontSize: 22,
                    fontMood: 'serif',
                    tracking: 30,
                    color: [0.80, 0.80, 0.80],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.62,
                    landscape: { posX_pct: 0.50, posY_pct: 0.66, baseFontSize: 18 }
                },
                {
                    layerName: 'TXT_Cities_Footer',
                    defaultText: 'PARIS • MILAN • TOKYO • NEW YORK',
                    baseFontSize: 15,
                    fontMood: 'sans',
                    tracking: 180,
                    color: [0.60, 0.60, 0.60],
                    justification: 'CENTER',
                    alignY: 'BOTTOM',
                    posX_pct: 0.50,
                    posY_pct: 0.88,
                    landscape: { posX_pct: 0.50, posY_pct: 0.88, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Vogue_Top',
                    targetLayer: 'TXT_Brand_Header',
                    matchWidth: false,
                    fixedWidth: 160,
                    thickness: 1.5,
                    color: [1, 1, 1],
                    opacity: 50,
                    offsetX: 0,
                    offsetY: 16
                }
            ]
        },

        creativeEditorial: {
            id: 'creativeEditorial',
            name: 'Creative Stories N°12',
            category: 'magazine',
            hint: 'Magazine issue tag, bold Didot headline & 4K Rec.709 stamp',
            defaultMood: 'serif',
            elements: [
                {
                    layerName: 'TXT_Issue_Meta',
                    defaultText: 'ISSUE N° 12 — CREATIVE STORIES',
                    baseFontSize: 17,
                    fontMood: 'sans',
                    tracking: 180,
                    color: [0.75, 0.75, 0.75],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.16,
                    landscape: { posX_pct: 0.08, posY_pct: 0.16, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Hero_Title',
                    defaultText: 'Begini\nPungkasnya.',
                    baseFontSize: 94,
                    fontMood: 'serif',
                    tracking: -30,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.38,
                    landscape: { posX_pct: 0.08, posY_pct: 0.42, baseFontSize: 78 }
                },
                {
                    layerName: 'TXT_Story_Excerpt',
                    defaultText: 'Setiap cerita punya akhir yang tenang,\ntanpa perlu penjelasan yang terlalu panjang.',
                    baseFontSize: 23,
                    fontMood: 'sans',
                    tracking: 35,
                    color: [0.85, 0.85, 0.85],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.58,
                    landscape: { posX_pct: 0.08, posY_pct: 0.64, baseFontSize: 19 }
                },
                {
                    layerName: 'TXT_Rec_Stamp',
                    defaultText: 'RECORDED IN 4K • COLOR REC.709',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 120,
                    color: [0.65, 0.65, 0.65],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.10,
                    posY_pct: 0.88,
                    landscape: { posX_pct: 0.08, posY_pct: 0.88, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Issue_Divider',
                    targetLayer: 'TXT_Issue_Meta',
                    matchWidth: false,
                    fixedWidth: 100,
                    thickness: 2,
                    color: [1, 1, 1],
                    opacity: 70,
                    offsetX: 0,
                    offsetY: 14
                }
            ]
        },

        bazaarDropCap: {
            id: 'bazaarDropCap',
            name: 'Drop-Cap Editorial',
            category: 'magazine',
            hint: 'Asymmetric layout: giant drop-cap letter M with editorial right-aligned paragraph',
            defaultMood: 'serif',
            elements: [
                {
                    layerName: 'TXT_Drop_Letter',
                    defaultText: 'M',
                    baseFontSize: 140,
                    fontMood: 'serif',
                    tracking: -5,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.22,
                    landscape: { posX_pct: 0.08, posY_pct: 0.24, baseFontSize: 110 }
                },
                {
                    layerName: 'TXT_Title_NextTo_Drop',
                    defaultText: 'EMORIES IN\nNOVEMBER',
                    baseFontSize: 38,
                    fontMood: 'serif',
                    tracking: 40,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.32,
                    posY_pct: 0.24,
                    landscape: { posX_pct: 0.28, posY_pct: 0.26, baseFontSize: 30 }
                },
                {
                    layerName: 'TXT_Drop_Excerpt',
                    defaultText: 'Quiet mornings, damp autumn breeze,\nand a coffee cup still steaming in silence.\nWe hold on to moments that refuse to fade.',
                    baseFontSize: 21,
                    fontMood: 'sans',
                    tracking: 25,
                    color: [0.85, 0.85, 0.85],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.54,
                    landscape: { posX_pct: 0.08, posY_pct: 0.60, baseFontSize: 18 }
                },
                {
                    layerName: 'TXT_Bazaar_Footer',
                    defaultText: 'BAZAAR ARCHIVE // ISSUE NO. 88',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 140,
                    color: [0.65, 0.65, 0.65],
                    justification: 'RIGHT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.90,
                    posY_pct: 0.88,
                    landscape: { posX_pct: 0.92, posY_pct: 0.88, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Drop_Divider',
                    targetLayer: 'TXT_Title_NextTo_Drop',
                    matchWidth: false,
                    fixedWidth: 120,
                    thickness: 1.5,
                    color: [1, 1, 1],
                    opacity: 60,
                    offsetX: 0,
                    offsetY: 20
                }
            ]
        },

        // ═══════════════════════════════════════════════════════════════════
        // 4. CORNER MINIMALIST (QUIET DIAGONAL / SUBTLE PINS)
        // ═══════════════════════════════════════════════════════════════════
        cornerMinimalNote: {
            id: 'cornerMinimalNote',
            name: 'Diagonal Corner Note',
            category: 'minimal',
            hint: 'Subtle opposite corners: Top-Left issue stamp & Bottom-Right aesthetic note',
            defaultMood: 'sans',
            elements: [
                {
                    layerName: 'TXT_Top_Left_Issue',
                    defaultText: 'OCTOBER 2025 // VOL. 03',
                    baseFontSize: 16,
                    fontMood: 'sans',
                    tracking: 160,
                    color: [0.75, 0.75, 0.75],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.08,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.06, posY_pct: 0.07, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Bottom_Right_Note',
                    defaultText: 'Nikmati sementara yang ada.\nSemua akan berlalu pada waktunya.',
                    baseFontSize: 24,
                    fontMood: 'serif',
                    tracking: 30,
                    color: [1, 1, 1],
                    justification: 'RIGHT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.92,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.94, posY_pct: 0.93, baseFontSize: 20 }
                }
            ]
        },

        bottomCinemaSub: {
            id: 'bottomCinemaSub',
            name: 'Cinematic Subtitle Bar',
            category: 'minimal',
            hint: 'Film look: Top-Right camera tag and Bottom-Center cinematic dialogue subtitle',
            defaultMood: 'sans',
            elements: [
                {
                    layerName: 'TXT_Top_Right_Camera',
                    defaultText: 'ASPECT 2.39:1 // ARRI ALEXA MINI',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 140,
                    color: [0.60, 0.60, 0.60],
                    justification: 'RIGHT',
                    alignY: 'TOP',
                    posX_pct: 0.92,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.94, posY_pct: 0.07, baseFontSize: 13 }
                },
                {
                    layerName: 'TXT_Bottom_Subtitle',
                    defaultText: '“We were just strangers with memories.”',
                    baseFontSize: 28,
                    fontMood: 'sans',
                    tracking: 40,
                    color: [1, 1, 1],
                    justification: 'CENTER',
                    alignY: 'BOTTOM',
                    posX_pct: 0.50,
                    posY_pct: 0.86,
                    landscape: { posX_pct: 0.50, posY_pct: 0.88, baseFontSize: 24 }
                },
                {
                    layerName: 'TXT_Bottom_Chapter',
                    defaultText: '— CHAPTER 04 : THE DEPARTURE',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 160,
                    color: [0.65, 0.65, 0.65],
                    justification: 'CENTER',
                    alignY: 'BOTTOM',
                    posX_pct: 0.50,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.50, posY_pct: 0.93, baseFontSize: 12 }
                }
            ]
        },

        solitudeDiary: {
            id: 'solitudeDiary',
            name: 'Solitude Diary',
            category: 'minimal',
            hint: 'Autumn journal note: centered italic script hero and quiet reflections',
            defaultMood: 'script',
            elements: [
                {
                    layerName: 'TXT_Date_Header',
                    defaultText: 'OCTOBER 19 • AUTUMN NOTE',
                    baseFontSize: 17,
                    fontMood: 'serif',
                    tracking: 140,
                    color: [0.70, 0.70, 0.70],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.16,
                    landscape: { posX_pct: 0.50, posY_pct: 0.14, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Hero_Title',
                    defaultText: 'Nikmati Sementara\nyang Ada.',
                    baseFontSize: 84,
                    fontMood: 'script',
                    tracking: -5,
                    color: [1, 1, 1],
                    justification: 'CENTER',
                    alignY: 'CENTER',
                    posX_pct: 0.50,
                    posY_pct: 0.38,
                    landscape: { posX_pct: 0.50, posY_pct: 0.38, baseFontSize: 70 }
                },
                {
                    layerName: 'TXT_Diary_Quote',
                    defaultText: 'Not all days need to be deeply productive.\nSome days are just meant to be felt and lived.',
                    baseFontSize: 22,
                    fontMood: 'sans',
                    tracking: 35,
                    color: [0.85, 0.85, 0.85],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.58,
                    landscape: { posX_pct: 0.50, posY_pct: 0.62, baseFontSize: 18 }
                },
                {
                    layerName: 'TXT_Chapter_Footer',
                    defaultText: 'CHAPTER 07 / END OF VOLUME',
                    baseFontSize: 15,
                    fontMood: 'sans',
                    tracking: 200,
                    color: [0.60, 0.60, 0.60],
                    justification: 'CENTER',
                    alignY: 'BOTTOM',
                    posX_pct: 0.50,
                    posY_pct: 0.86,
                    landscape: { posX_pct: 0.50, posY_pct: 0.88, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Diary_Divider',
                    targetLayer: 'TXT_Hero_Title',
                    matchWidth: false,
                    fixedWidth: 70,
                    thickness: 1.5,
                    color: [1, 1, 1],
                    opacity: 50,
                    offsetX: 0,
                    offsetY: 20
                }
            ]
        },

        // ═══════════════════════════════════════════════════════════════════
        // 5. TECH, CYBER, BRUTALIST & NOW PLAYING
        // ═══════════════════════════════════════════════════════════════════
        rawExifDump: {
            id: 'rawExifDump',
            name: 'Raw Camera EXIF Dump',
            category: 'archive',
            hint: 'Technical camera dump: CR3 stamp, heavy sans display & location coordinate grid',
            defaultMood: 'mono',
            elements: [
                {
                    layerName: 'TXT_File_Name',
                    defaultText: 'FILE_0921_DUMP.CR3',
                    baseFontSize: 20,
                    fontMood: 'mono',
                    tracking: 90,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.16,
                    landscape: { posX_pct: 0.08, posY_pct: 0.16, baseFontSize: 17 }
                },
                {
                    layerName: 'TXT_Hero_Title',
                    defaultText: 'RAW\nMEMORY',
                    baseFontSize: 90,
                    fontMood: 'sans',
                    tracking: -20,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.36,
                    landscape: { posX_pct: 0.08, posY_pct: 0.40, baseFontSize: 74 }
                },
                {
                    layerName: 'TXT_Exif_Grid',
                    defaultText: 'ISO 400 • 35MM • F/2.0\n1920x1080 24FPS\nCOLOR PROFILE: FILM_VINTAGE',
                    baseFontSize: 21,
                    fontMood: 'mono',
                    tracking: 50,
                    color: [0.80, 0.80, 0.80],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.58,
                    landscape: { posX_pct: 0.08, posY_pct: 0.64, baseFontSize: 18 }
                },
                {
                    layerName: 'TXT_Location_Tag',
                    defaultText: 'OCT 2025 // TOKYO, JP [35.6764° N]',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 120,
                    color: [0.65, 0.65, 0.65],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.10,
                    posY_pct: 0.88,
                    landscape: { posX_pct: 0.08, posY_pct: 0.88, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Exif_Bracket',
                    targetLayer: 'TXT_File_Name',
                    matchWidth: false,
                    fixedWidth: 150,
                    thickness: 2,
                    color: [1, 1, 1],
                    opacity: 85,
                    offsetX: 0,
                    offsetY: 16
                }
            ]
        },

        musicPlayerDump: {
            id: 'musicPlayerDump',
            name: 'Now Playing Aesthetic',
            category: 'editorial',
            hint: 'Music stream UI: track title, artist tag, audio progress bar and timestamps',
            defaultMood: 'sans',
            elements: [
                {
                    layerName: 'TXT_Top_Header',
                    defaultText: 'NOW PLAYING • SPOTIFY AUDIO',
                    baseFontSize: 16,
                    fontMood: 'sans',
                    tracking: 160,
                    color: [0.75, 0.75, 0.75],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.16,
                    landscape: { posX_pct: 0.50, posY_pct: 0.14, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Track_Title',
                    defaultText: 'Golden Hour',
                    baseFontSize: 72,
                    fontMood: 'serif',
                    tracking: -15,
                    color: [1, 1, 1],
                    justification: 'CENTER',
                    alignY: 'CENTER',
                    posX_pct: 0.50,
                    posY_pct: 0.40,
                    landscape: { posX_pct: 0.50, posY_pct: 0.40, baseFontSize: 60 }
                },
                {
                    layerName: 'TXT_Artist_Name',
                    defaultText: 'JVKE • AESTHETIC REELS MIX',
                    baseFontSize: 20,
                    fontMood: 'sans',
                    tracking: 80,
                    color: [0.85, 0.85, 0.85],
                    justification: 'CENTER',
                    alignY: 'TOP',
                    posX_pct: 0.50,
                    posY_pct: 0.52,
                    landscape: { posX_pct: 0.50, posY_pct: 0.54, baseFontSize: 16 }
                },
                {
                    layerName: 'TXT_Time_Elapsed',
                    defaultText: '01:24',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 60,
                    color: [0.65, 0.65, 0.65],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.15,
                    posY_pct: 0.84,
                    landscape: { posX_pct: 0.20, posY_pct: 0.86, baseFontSize: 13 }
                },
                {
                    layerName: 'TXT_Time_Remaining',
                    defaultText: '-02:18',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 60,
                    color: [0.65, 0.65, 0.65],
                    justification: 'RIGHT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.85,
                    posY_pct: 0.84,
                    landscape: { posX_pct: 0.80, posY_pct: 0.86, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Music_Progress',
                    matchWidth: false,
                    fixedWidth: 260,
                    thickness: 2,
                    color: [1, 1, 1],
                    opacity: 70,
                    posX_pct: 0.50,
                    posY_pct: 0.80
                }
            ]
        },

        brutalistPoster: {
            id: 'brutalistPoster',
            name: 'Y2K Brutalist Typography',
            category: 'archive',
            hint: 'Bold stark brutalist poster: perimeter brackets, heavy headline & reboot tag',
            defaultMood: 'sans',
            elements: [
                {
                    layerName: 'TXT_Corner_TL',
                    defaultText: '[01/99]',
                    baseFontSize: 18,
                    fontMood: 'mono',
                    tracking: 100,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.08,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.06, posY_pct: 0.07, baseFontSize: 15 }
                },
                {
                    layerName: 'TXT_Corner_TR',
                    defaultText: 'ARCHIVE_2025',
                    baseFontSize: 16,
                    fontMood: 'mono',
                    tracking: 140,
                    color: [1, 1, 1],
                    justification: 'RIGHT',
                    alignY: 'TOP',
                    posX_pct: 0.92,
                    posY_pct: 0.08,
                    landscape: { posX_pct: 0.94, posY_pct: 0.07, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Hero_Title',
                    defaultText: 'NEVER\nMIND.',
                    baseFontSize: 110,
                    fontMood: 'sans',
                    tracking: -40,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'CENTER',
                    posX_pct: 0.08,
                    posY_pct: 0.44,
                    landscape: { posX_pct: 0.06, posY_pct: 0.44, baseFontSize: 88 }
                },
                {
                    layerName: 'TXT_Corner_BL',
                    defaultText: 'SYSTEM FAULT // CORE 01',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 120,
                    color: [0.70, 0.70, 0.70],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.08,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.06, posY_pct: 0.93, baseFontSize: 12 }
                },
                {
                    layerName: 'TXT_Corner_BR',
                    defaultText: '[REBOOT SEQUENCE]',
                    baseFontSize: 14,
                    fontMood: 'mono',
                    tracking: 120,
                    color: [0.70, 0.70, 0.70],
                    justification: 'RIGHT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.92,
                    posY_pct: 0.92,
                    landscape: { posX_pct: 0.94, posY_pct: 0.93, baseFontSize: 12 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Brutalist_Bar',
                    targetLayer: 'TXT_Hero_Title',
                    matchWidth: false,
                    fixedWidth: 140,
                    thickness: 3,
                    color: [1, 1, 1],
                    opacity: 90,
                    offsetX: 0,
                    offsetY: 24
                }
            ]
        },

        tokyoNightBadge: {
            id: 'tokyoNightBadge',
            name: 'Tokyo Night Aesthetic',
            category: 'archive',
            hint: 'Japanese neon aesthetic: kanji title, vertical side bar, English quote & date',
            defaultMood: 'sans',
            elements: [
                {
                    layerName: 'TXT_Top_Tag',
                    defaultText: 'TOKYO NIGHT // 東京の夜',
                    baseFontSize: 17,
                    fontMood: 'sans',
                    tracking: 160,
                    color: [0.80, 0.80, 0.80],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.16,
                    landscape: { posX_pct: 0.08, posY_pct: 0.16, baseFontSize: 14 }
                },
                {
                    layerName: 'TXT_Kanji_Hero',
                    defaultText: '夜の静寂',
                    baseFontSize: 90,
                    fontMood: 'sans',
                    tracking: 50,
                    color: [1, 1, 1],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.36,
                    landscape: { posX_pct: 0.08, posY_pct: 0.40, baseFontSize: 74 }
                },
                {
                    layerName: 'TXT_English_Subtitle',
                    defaultText: 'Silence of the city under midnight rain.',
                    baseFontSize: 22,
                    fontMood: 'serif',
                    tracking: 40,
                    color: [0.85, 0.85, 0.85],
                    justification: 'LEFT',
                    alignY: 'TOP',
                    posX_pct: 0.10,
                    posY_pct: 0.54,
                    landscape: { posX_pct: 0.08, posY_pct: 0.62, baseFontSize: 18 }
                },
                {
                    layerName: 'TXT_Bottom_Date',
                    defaultText: 'SHIBUYA CROSSING • 02:44 AM',
                    baseFontSize: 15,
                    fontMood: 'mono',
                    tracking: 140,
                    color: [0.65, 0.65, 0.65],
                    justification: 'LEFT',
                    alignY: 'BOTTOM',
                    posX_pct: 0.10,
                    posY_pct: 0.88,
                    landscape: { posX_pct: 0.08, posY_pct: 0.88, baseFontSize: 13 }
                }
            ],
            accents: [
                {
                    layerName: 'LINE_Neon_Divider',
                    targetLayer: 'TXT_Top_Tag',
                    matchWidth: false,
                    fixedWidth: 80,
                    thickness: 2,
                    color: [0, 0.8, 1],
                    opacity: 80,
                    offsetX: 0,
                    offsetY: 14
                }
            ]
        },

        minimalLowerThird: {
            id: 'minimalLowerThird',
            name: 'Minimal Lower Third',
            category: 'minimal',
            hint: 'Clean broadcast-ready title + role line with crisp left accent bar',
            defaultMood: 'clean',
            elements: [
                {
                    id: 'TXT_Name',
                    defaultText: 'AKIRA TANAKA',
                    fontSize: 48,
                    tracking: 40,
                    fillColor: [1, 1, 1],
                    justification: 'left',
                    role: 'hero',
                    posOffset: [-340, 250]
                },
                {
                    id: 'TXT_Role',
                    defaultText: 'MOTION DIRECTOR · TOKYO',
                    fontSize: 18,
                    tracking: 220,
                    fillColor: [0.7, 0.75, 0.8],
                    justification: 'left',
                    role: 'sub',
                    posOffset: [-340, 292]
                }
            ],
            accents: [
                {
                    layerName: 'BAR_Lower_Accent',
                    targetLayer: 'TXT_Name',
                    matchWidth: false,
                    fixedWidth: 4,
                    thickness: 66,
                    color: [0, 0.85, 0.65],
                    opacity: 100,
                    offsetX: -20,
                    offsetY: 14
                }
            ]
        },

        posterHeroSplit: {
            id: 'posterHeroSplit',
            name: 'Poster Hero Split',
            category: 'magazine',
            hint: 'Bold stacked cover headline with top-right issue tag and thin rule',
            defaultMood: 'cinematic',
            elements: [
                {
                    id: 'TXT_Issue',
                    defaultText: 'VOL. 04 / EDITION',
                    fontSize: 16,
                    tracking: 260,
                    fillColor: [0.85, 0.85, 0.85],
                    justification: 'right',
                    role: 'tag',
                    posOffset: [360, -170]
                },
                {
                    id: 'TXT_Display_Top',
                    defaultText: 'FUTURE',
                    fontSize: 112,
                    tracking: -20,
                    fillColor: [1, 1, 1],
                    justification: 'left',
                    role: 'hero',
                    posOffset: [-360, -45]
                },
                {
                    id: 'TXT_Display_Bot',
                    defaultText: 'ARCHIVE',
                    fontSize: 112,
                    tracking: -20,
                    fillColor: [0.88, 0.9, 0.94],
                    justification: 'left',
                    role: 'hero',
                    posOffset: [-360, 65]
                }
            ],
            accents: [
                {
                    layerName: 'RULE_Poster_Header',
                    targetLayer: 'TXT_Issue',
                    matchWidth: false,
                    fixedWidth: 720,
                    thickness: 2,
                    color: [1, 1, 1],
                    opacity: 35,
                    offsetX: -360,
                    offsetY: 22
                }
            ]
        }
    };
})();
