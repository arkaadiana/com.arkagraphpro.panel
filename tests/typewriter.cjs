// Host mocks verify expressions and cleanup; font rasterization needs live AE.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
module.exports = function runTypewriterTests() {
    const host = vm.createContext({});
    for (const file of ['text-properties', 'text-expression-builders']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '../host/text/' + file + '.jsx'), 'utf8'), host);
    }
    let checks = 0;
    const plain = v => JSON.parse(JSON.stringify(v));
    function eq(actual, expected, label) { assert.deepEqual(plain(actual), expected, label); checks++; }
    const original = {text:'SAY YES',fontSize:100};
    const source = {valueAtTime(t, pre) { assert.equal(pre, true); return {...original}; }};
    let measured = '', removed = 0, fail = false;
    const layer = {selected:true,property:() => ({property:() => source})};
    const other = {selected:true};
    const comp = {selectedLayers:[layer,other],layers:{addText() {
        layer.selected = other.selected = false;
        return {
            property:() => ({property:() => ({setValue(doc) { measured = doc.text; }})}),
            sourceRectAtTime() {
                if (fail) throw new Error('Font measurement failed');
                return measured === '|' ? {top:-76,height:100} : measured === '\u2588' ? {top:-90,height:110} : {top:-72,height:72};
            },
            remove() { removed++; }
        };
    }}};
    layer.containingComp = comp;
    const metrics = host.arkaGraphMeasureTypewriterCursor(layer, 2);
    eq(metrics, {pipe:-10,block:-1,fontSize:100}, 'Cursor centers use ink bounds instead of the font baseline');
    eq(original, {text:'SAY YES',fontSize:100}, 'Measurement leaves source text unchanged');
    eq([removed,layer.selected,other.selected], [1,true,true], 'Measurement removes its layer and restores selection');
    fail = true;
    assert.throws(() => host.arkaGraphMeasureTypewriterCursor(layer, 2), /Font measurement failed/);
    eq([removed,layer.selected,other.selected], [2,true,true], 'Failed measurement also removes its layer and restores selection');

    function group() {
        const children = [];
        return {children,addProperty(name) {
            let child;
            if (name === 'ADBE Text Animator') {
                const props = group(), selectors = group();
                child = {property:n => n === 'ADBE Text Animator Properties' ? props : selectors};
            } else if (name === 'ADBE Text Expressible Selector') {
                const amount = {canSetExpression:true};
                child = {property:() => amount};
            } else child = {canSetExpression:true,setValue(v) { this.value = v; }};
            children.push(child); return child;
        }};
    }
    const animators = group(), name = 'Typewriter Cursor';
    const positionAnimator = host.arkaGraphBuildTypewriterCursorPositionAnimator(animators, name, metrics);
    const colorAnimator = host.arkaGraphBuildTypewriterCursorColorAnimator(animators, name, [0,1,0,1]);
    const opacityAnimator = host.arkaGraphBuildTypewriterCursorOpacityAnimator(animators, name);
    const position = positionAnimator.property('ADBE Text Animator Properties').children[0].expression;
    const amount = a => a.property('ADBE Text Selectors').children[0].property().expression;
    const code = host.arkaGraphBuildTypewriterSourceTextExpression('IN ['+name+']', 'OUT ['+name+']', name);
    function scope(time, stable, symbol, rate, index = 8, total = 8) {
        const effects = {'Cursor Symbol':symbol,'Stable Position':stable,'Cursor Blink Rate':rate,'Match Text Color':0};
        return {
            time,value:original.text,textIndex:index,textTotal:total,thisLayer:{inPoint:0,outPoint:20},
            text:{sourceText:{style:{fontSize:100}}},
            marker:{numKeys:2,key:i => ({comment:(i===1?'IN':'OUT')+' ['+name+']',time:i===1?1:18})},
            effect:n => () => effects[n.slice(4,n.indexOf(' ['))]
        };
    }
    function evaluate(code, s) { return vm.runInNewContext(code, s); }
    for (const rate of [0.1,0.2,0.5,0.9,1,3,8]) for (const stable of [0,1]) {
        // Keep the test inside the hold interval for slow and fast rates.
        const start = Math.ceil(2 * rate) / rate;
        for (const [time,on] of [[start + 0.1/rate,true],[start + 0.6/rate,false]]) {
            const s = scope(time,stable,1,rate);
            eq(evaluate(code,s), 'SAY YES'+(stable || on ? '|' : ''), 'Source cursor blinking at '+rate+'x');
            eq(evaluate(amount(opacityAnimator),s), stable && !on ? 100 : 0, 'Stable opacity follows selected blink rate');
            eq(evaluate(amount(positionAnimator),s), stable || on ? 100 : 0, 'Only a present cursor receives alignment');
            eq(evaluate(amount(colorAnimator),s), stable || on ? 100 : 0, 'Hidden dynamic cursor never recolors the final letter');
        }
    }
    for (const symbol of [1,2,3,4]) {
        const s = scope(2,1,symbol,1);
        s.value = [0,0];
        eq(evaluate(position,s), [0,symbol===1?-10:symbol===3?-1:0], 'Pipe and block align; underline keeps its baseline');
        s.text.sourceText.style.fontSize = 200;
        s.value = [0,0,0];
        eq(evaluate(position,s), [0,symbol===1?-20:symbol===3?-2:0,0], 'Alignment scales with font size and respects property dimensions');
        eq(evaluate(amount(positionAnimator),scope(2,1,symbol,1,1,8)), 0, 'Letters before cursor keep their positions');
    }
    eq(evaluate(code,scope(0.5,1,1,0.1)), 'SAY|', 'Typing still reveals characters');
    eq(evaluate(code,scope(19,1,1,0.1)), 'SAY|', 'OUT still removes characters');
    eq(evaluate(code,scope(2,1,4,0.1)), 'SAY YES', 'None adds no cursor');

    const revealExpr = host.arkaGraphBuildTypewriterRevealExpression('IN ['+name+']', 'OUT ['+name+']');
    eq(evaluate(revealExpr, scope(0.5,1,1,3,3,7)), 0, 'Non-destructive reveal shows char 3 at mid-type');
    eq(evaluate(revealExpr, scope(0.5,1,1,3,5,7)), 100, 'Non-destructive reveal hides char 5 at mid-type');
    eq(evaluate(revealExpr, scope(2,1,1,3,7,7)), 0, 'Non-destructive reveal shows all chars during hold');
    eq(evaluate(revealExpr, scope(19,1,1,3,4,7)), 100, 'Non-destructive reveal hides char 4 during OUT');

    const cursorSrcExpr = host.arkaGraphBuildTypewriterCursorLayerSourceExpression('IN ['+name+']', 'OUT ['+name+']', name);
    const cursorSelExpr = host.arkaGraphBuildTypewriterCursorLayerSelectorExpression('IN ['+name+']', 'OUT ['+name+']', name);
    function cursorScope(time, symbol, rate, textIndex, fullText) {
        const effects = {'Cursor Symbol':symbol,'Stable Position':1,'Cursor Blink Rate':rate,'Match Text Color':1};
        const pLayer = {
            inPoint: 0,
            outPoint: 20,
            text: { sourceText: { value: fullText, style: { setText: s => s, fontSize: 100 } } },
            marker: { numKeys: 2, key: i => ({ comment: (i===1?'IN':'OUT')+' ['+name+']', time: i===1?1:18 }) },
            effect: n => () => effects[n.slice(4, n.indexOf(' ['))]
        };
        return { time, textIndex, thisLayer: { parent: pLayer } };
    }
    eq(evaluate(cursorSrcExpr, cursorScope(0.5,1,3,4,'SAY YES')), 'SAY| YES', 'Cursor layer inserts pipe at active count');
    eq(evaluate(cursorSelExpr, cursorScope(0.5,1,3,4,'SAY YES')), 0, 'Cursor layer shows only active cursor glyph');
    eq(evaluate(cursorSelExpr, cursorScope(0.5,1,3,2,'SAY YES')), 100, 'Cursor layer hides prefix letters');
    eq(evaluate(cursorSelExpr, cursorScope(2,4,3,8,'SAY YES')), 100, 'Cursor layer hides cursor when symbol is None');
    eq(evaluate(cursorSelExpr, cursorScope(2,1,3,6,'HI\rBY')), 100, 'Cursor layer skips line breaks in textIndex');
    eq(evaluate(cursorSelExpr, cursorScope(2,1,3,5,'HI\rBY')), 0, 'Cursor layer places cursor at newline-adjusted index');

    const anchorCtx = vm.createContext({
        MaskMode: { NONE: 6812, ADD: 6813, SUBTRACT: 6814, INTERSECT: 6815 },
        JSON, Math, Number, String, Array, Infinity, isFinite
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..','host/core/anchor-point.jsx'),'utf8'), anchorCtx);
    const maskedLayer = {
        width: 1000,
        height: 1000,
        nullLayer: false,
        property: n => n === 'ADBE Mask Parade' ? {
            numProperties: 1,
            property: () => ({
                maskMode: 6813,
                inverted: false,
                property: pn => pn === 'ADBE Mask Shape'
                    ? { valueAtTime: () => ({ closed: true, vertices: [[300,200],[700,200],[700,500],[300,500]], inTangents: [[0,0],[0,0],[0,0],[0,0]], outTangents: [[0,0],[0,0],[0,0],[0,0]] }) }
                    : { valueAtTime: () => 0 }
            })
        } : null
    };
    const mBounds = anchorCtx.arkaGraphAnchorBounds(maskedLayer, 0, { bounds: 'auto', extents: false });
    eq({ left: mBounds.left, top: mBounds.top, width: mBounds.width, height: mBounds.height, mode: mBounds.mode }, { left: 300, top: 200, width: 400, height: 300, mode: 'mask' }, 'Anchor bounds resolves active ADD mask');
    const uBounds = anchorCtx.arkaGraphAnchorBounds(maskedLayer, 0, { bounds: 'layer', extents: false });
    eq({ left: uBounds.left, top: uBounds.top, width: uBounds.width, height: uBounds.height, mode: uBounds.mode }, { left: 0, top: 0, width: 1000, height: 1000, mode: 'layer' }, 'Explicit layer bounds ignores mask');

    return checks;
};
if (require.main === module) console.log('PASS: '+module.exports()+' typewriter checks');
