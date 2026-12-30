const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const source = name => fs.readFileSync(path.join(root, name), 'utf8');
const panel = { console, window: null };
panel.window = panel;
vm.createContext(panel);
function load(name, context = panel) { vm.runInContext(source(name), context, { filename: name }); }
for (const name of ['core', 'bezier', 'elastic', 'bounce', 'steps', 'wave', 'custom', 'index']) load('src/engines/' + name + '.js');
load('src/expressions/looping.js');
for (const name of ['shake-defaults', 'shake-math', 'shake-expression']) load('src/shake/' + name + '.js');
load('src/presets/shake-presets.js');
const engine = panel.ArkaGraphEngine;
let checks = 0;
function near(actual, expected, label, tolerance = 1e-7) {
    checks++;
    if (Array.isArray(expected)) {
        assert.equal(actual.length, expected.length, label);
        expected.forEach((v, i) => near(actual[i], v, label + '[' + i + ']', tolerance));
    } else {
        assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
            label + ': actual=' + actual + ', expected=' + expected);
    }
}
function expressionAt(code, time, values = [0, 1], times = [0, 1]) {
    return runExpression(code, { time, value: values[0],
        thisProperty: { numKeys: times.length },
        key: i => ({ time: times[i - 1], value: values[i - 1] }),
        posterizeTime() {} });
}
const expressionContext = vm.createContext({});
const compiled = new Map();
function runExpression(code, context) {
    Object.assign(expressionContext, context);
    if (!compiled.has(code)) compiled.set(code, new vm.Script(code));
    return compiled.get(code).runInContext(expressionContext);
}

for (const key of Object.keys(engine.registry)) {
    const cases = [engine.clone(engine.get(key).defaults)];
    if (key === 'custom') cases.push({ anchors: [{t: 0.2, v: -3}, {t: 0.2, v: 2}, {t: 0.8, v: 4}] }, { anchors: [] });
    if (key === 'bezier') cases.push({x1: 0, y1: 0.8, x2: 0, y2: -0.3}, {x1: 1, y1: 2, x2: 1, y2: 1}, {x1: 0.123456789, y1: -2, x2: 0.9, y2: 3});
    if (key === 'steps') cases.push({ count: 4, curve: 'scurve' });
    for (const params of cases) {
        const code = engine.expression(key, params);
        for (const sample of engine.sample(key, params, 101)) {
            near(expressionAt(code, sample.t), sample.v, key + ' preview/expression t=' + sample.t);
        }
        near(expressionAt(code, 0.37, [[20, -10, 5], [10, 50, 7]]),
            [20 - 10 * expressionAt(code, 0.37), -10 + 60 * expressionAt(code, 0.37), 5 + 2 * expressionAt(code, 0.37)], key + ' vector');
    }
}

const shakeMath = panel.ArkaGraphShakeMath;
const shakeExpr = panel.ArkaGraphShakeExpression;
const defaults = panel.ArkaGraphShakeDefaults.clone();
const markerList = [{ time: 0.4, duration: 0 }, { time: 1.2, duration: 0.6 }];
function shakeAt(code, t, value, markers = markerList, c = {}) {
    return runExpression(code, { time: t, value, inPoint: c.inPoint || 0, outPoint: (c.inPoint || 0) + 2,
        thisComp: { workAreaStart: c.workAreaStart || 0, workAreaDuration: 1.5 },
        effect() { throw new Error('No exposed control'); },
        marker: { numKeys: markers.length,
            nearestKey(t) { let i = 0; markers.forEach((m, j) => { if (Math.abs(m.time-t) < Math.abs(markers[i].time-t)) i = j; }); return { index: i+1 }; },
            key(i) { return markers[i-1]; } } });
}
const shakeCases = [];
for (const preset of panel.ArkaGraphShakePresets.DEFAULTS) shakeCases.push(Object.assign({}, defaults, preset.params));
for (const mode of ['constant', 'impact', 'fadeIn', 'fadeOut', 'fadeInOut', 'hybridMarker']) {
    for (const trigger of ['layer', 'markers', 'workArea', 'custom']) {
        shakeCases.push(Object.assign({}, defaults, { envelopeMode: mode, trigger,
            seed: 0, scaleUniform: false, scaleX: 12, scaleY: 23, rotX: 3, rotY: 4,
            skewAmount: 7, opacityFlicker: 13, posZ: 11, speed: 1.7, holdFps: 12,
            attack: 0, hold: 0, decay: 0.65, customStart: 0.2, customDuration: 1.4 }));
    }
}
shakeCases.push(Object.assign({}, defaults, {envelopeMode: 'hybridMarker', trigger: 'markers', scaleMode: 'pulse', scaleUniform: false, scaleX: 20, scaleY: 30, masterIntensity: 150}));
shakeCases.push(Object.assign({}, defaults, {envelopeMode: 'fadeInOut', attack: 0.3, hold: 0.4, decay: 0.8, envelopeLoop: true, timeOffset: -0.2}));
for (const state of shakeCases) {
    const bundle = shakeExpr.generateExpressionBundle(state);
    for (const t of [-0.1, 0, 0.19, 0.4, 0.55, 0.9, 1.2, 1.43, 1.99, 2.3]) {
        const c = { inPoint: 0.1, workAreaStart: 0.2, workAreaDuration: 1.5, markers: markerList };
        const e = shakeMath.evaluateShake(t, state, 2, false, c);
        const label = 'Shake ' + state.envelopeMode + '/' + state.trigger + ' t=' + t;
        near(shakeAt(bundle.position3D, t, [10, 20, 30], markerList, c), [10+e.x, 20+e.y, 30+e.z], label + ' position', 1e-5);
        near(shakeAt(bundle.scale, t, [100, 90, 80], markerList, c), [100+e.scaleX, 90+e.scaleY, 80], label + ' scale', 1e-5);
        near(shakeAt(bundle.scaleEffectX, t, 100, markerList, c), 100+e.scaleX, label + ' effect scale X', 1e-5);
        near(shakeAt(bundle.scaleEffectY, t, 90, markerList, c), 90+e.scaleY, label + ' effect scale Y', 1e-5);
        near(shakeAt(bundle.rotationZ, t, 10, markerList, c), 10+e.rotZ, label + ' rotation', 1e-5);
        near(shakeAt(bundle.skew, t, 0, markerList, c), e.skew, label + ' skew', 1e-5);
        near(shakeAt(bundle.opacity, t, 100, markerList, c), Math.max(0, 100-e.opacity), label + ' opacity', 1e-5);
    }
}

// ExtendScript host simulation: verify selection scope, signed multidimensional
// ease, playhead-independent Sync, bake sampling order, and failure recovery.
const PVT = {OneD:1, TwoD:2, ThreeD:3, TwoD_SPATIAL:4, ThreeD_SPATIAL:5, COLOR:6};
const KI = {LINEAR:1, BEZIER:2, HOLD:3};
let props = [], undoDepth = 0;
const comp = {time: 0, frameRate: 24, selectedLayers: [{}]};
const host = vm.createContext({ console, JSON, Array, Math, PropertyValueType:PVT,
    KeyframeInterpolationType:KI,
    KeyframeEase: function(speed, influence) {this.speed=speed; this.influence=influence;},
    app: { project: { activeItem:comp }, beginUndoGroup() {undoDepth++;}, endUndoGroup() {undoDepth--;} },
    arkaGraphGetActiveComposition: () => comp,
    arkaGraphCloseUndoGroup(started) { if (started) undoDepth--; },
});
load('host/core/ae-properties.jsx', host);
host.arkaGraphGetSelectedKeyframeProperties = () => props;
for (const name of ['native-ease', 'expressions', 'bake']) load('host/keyframes/'+name+'.jsx', host);
function property(type, times, values, selected = times.map((_,i)=>i+1)) {
    const dimensions = type === PVT.ThreeD ? 3 : type === PVT.TwoD ? 2 : 1;
    const keys = times.map((t,i)=>({time:t, value:values[i], incoming:KI.LINEAR, outgoing:KI.LINEAR,
        inEase:Array.from({length:dimensions},()=>({speed:0,influence:33.33})),
        outEase:Array.from({length:dimensions},()=>({speed:0,influence:33.33}))}));
    const result = {propertyValueType:type, canSetExpression:true, expression:'', expressionEnabled:false, expressionError:'',
        get numKeys() {return keys.length;}, get selectedKeys() {return selected;},
        keySelected:i=>selected.includes(i), keyTime:i=>keys[i-1].time, keyValue:i=>keys[i-1].value,
        keyInInterpolationType:i=>keys[i-1].incoming, keyOutInterpolationType:i=>keys[i-1].outgoing,
        keyInTemporalEase:i=>keys[i-1].inEase, keyOutTemporalEase:i=>keys[i-1].outEase,
        setInterpolationTypeAtKey(i, incoming, outgoing) {keys[i-1].incoming=incoming;keys[i-1].outgoing=outgoing;},
        setTemporalAutoBezierAtKey() {}, setTemporalContinuousAtKey() {},
        keyOutSpatialTangent:()=>[0,0,0],keyInSpatialTangent:()=>[0,0,0],
        setTemporalEaseAtKey(i, easeIn, easeOut) {
            assert.equal(easeIn.length, dimensions);assert.equal(easeOut.length, dimensions);
            keys[i-1].inEase=easeIn;keys[i-1].outEase=easeOut;
        },
        nearestKeyIndex:t=>keys.reduce((best,k,i)=>Math.abs(k.time-t)<Math.abs(keys[best].time-t)?i:best,0)+1,
        removeKey(i) {keys.splice(i-1,1);},
        valueAtTime(t) {
            if (this.expression) return expressionAt(this.expression,t,keys.map(k=>k.value),keys.map(k=>k.time));
            return keys[this.nearestKeyIndex(t)-1].value;
        },
        setValuesAtTimes(times, values) {
            this.sampled=times.map((t,i)=>({t,v:values[i]}));
            times.forEach((t,i)=>{let k=keys.find(k=>Math.abs(k.time-t)<1e-8);if(k)k.value=values[i];else keys.push({time:t,value:values[i],incoming:KI.BEZIER,outgoing:KI.BEZIER});});
            keys.sort((a,b)=>a.time-b.time);
        }, keys,
    };
    return result;
}
const bz={x1:0.2,y1:0.3,x2:0.7,y2:0.8};
const baseExpr=engine.expression('bezier',bz);
props=[property(PVT.TwoD_SPATIAL,[0,2],[[0,0],[100,0]])];
props[0].keyOutSpatialTangent=()=>[0,100];props[0].keyInSpatialTangent=()=>[0,100];
assert.ok(host.arkaGraphSpatialSegmentLength(props[0],1)>150,'Curved path length exceeds endpoint chord');
assert.equal(host.arkaGraphApplyNativeEase(bz.x1,bz.y1,bz.x2,bz.y2,baseExpr),'OK');
const curvedSync=JSON.parse(host.arkaGraphSyncFromAE());
for (const key of ['x1','y1','x2','y2']) near(curvedSync[key],bz[key],'Curved spatial roundtrip '+key);
props=[property(PVT.ThreeD,[1,3],[[0,10,3],[100,10,-7]])];
assert.equal(host.arkaGraphApplyNativeEase(bz.x1,bz.y1,bz.x2,bz.y2,baseExpr),'OK');
near(props[0].keys[0].outEase.map(e=>e.speed),[75,0,-7.5],'Native vector signed speed');
const scalar=property(PVT.OneD,[1,3],[0,100]);props=[scalar];
host.arkaGraphApplyNativeEase(bz.x1,bz.y1,bz.x2,bz.y2,baseExpr);
for(const playhead of [-4,1,2,10]) {
    comp.time=playhead;
    const synced=JSON.parse(host.arkaGraphSyncFromAE());
    for(const key of ['x1','y1','x2','y2']) near(synced[key],bz[key],'Sync '+key+' at '+playhead);
}
host.arkaGraphApplyNativeEase(0.2,8,0.7,-7,baseExpr);
const largeSync=JSON.parse(host.arkaGraphSyncFromAE());
near(largeSync.y1,8,'Sync preserves large positive overshoot');
near(largeSync.y2,-7,'Sync preserves large negative overshoot');
props=[property(PVT.OneD,[0,1,2,3],[0,10,20,30],[1,3])];
assert.match(host.arkaGraphApplyNativeEase(0.2,0,0.8,1,baseExpr),/^ERROR/);
assert.match(host.arkaGraphApplyExpression(baseExpr),/^ERROR/);
assert.match(host.arkaGraphBakeKeys(JSON.stringify(engine.sample('bezier',bz,120)),JSON.stringify({requestedSteps:30,expression:baseExpr})),/^ERROR/);
props=[property(PVT.COLOR,[0,1],[[0,0.1,0.2,1],[1,0.2,0.3,1]])];
assert.equal(host.arkaGraphApplyNativeEase(0.2,0,0.8,1,baseExpr),'OK');
assert.ok(props[0].expression.includes('var x1='));
props=[property(PVT.OneD,[0,1,2,3],[0,10,20,30],[2,3])];
assert.match(host.arkaGraphApplyExpression(baseExpr),/^OK/);
near(expressionAt(props[0].expression,0.5,[0,10,20,30],[0,1,2,3]),0,'Unselected interval preserves base value');
near(expressionAt(props[0].expression,1.5,[0,10,20,30],[0,1,2,3]),10+10*expressionAt(baseExpr,0.5),'Selected interval expression');
for (const hold of [false,true]) {
    props=[property(PVT.OneD,[0.13,1.87,3.1],[0,100,20])];
    const result=host.arkaGraphBakeKeys(JSON.stringify(engine.sample('bezier',bz,120)),JSON.stringify({requestedSteps:100,expression:baseExpr,hold}));
    assert.match(result,/^OK/);
    for (const sample of props[0].sampled) near(sample.v,expressionAt(baseExpr,sample.t,[0,100,20],[0.13,1.87,3.1]),'Bake exact source time');
    assert.equal(props[0].expression,'');
    const shared=props[0].keys[props[0].nearestKeyIndex(1.87)-1];
    assert.equal(shared.incoming,hold?KI.HOLD:KI.LINEAR);
    assert.equal(shared.outgoing,hold?KI.HOLD:KI.LINEAR);
    assert.ok(props[0].keys.some(k=>k.outgoing===(hold?KI.HOLD:KI.LINEAR)));
}
for (const [engineKey,envelope] of [['elastic',null],['wave','smooth'],['wave','constant'],['bounce',null]]) for (const vector of [false,true]) {
    const times=[0.13,1.87,3.1], values=vector?[[0,10,30],[100,60,-20],[-40,5,50]]:[0,100,-40];
    const params=engine.clone(engine.get(engineKey).defaults);
    if(envelope) params.envelope=envelope;
    const expr=engine.expression(engineKey,params);
    props=[property(vector?PVT.ThreeD:PVT.OneD,times,values)];
    assert.match(host.arkaGraphBakeKeys(JSON.stringify(engine.sample(engineKey,params,120)),JSON.stringify({requestedSteps:100,expression:expr})),/^OK/);
    for(const p of props[0].sampled) near(p.v,expressionAt(expr,p.t,values,times),engineKey+' Bake follows corrected expression');
    for(let i=0;i<times.length;i++) near(props[0].keys[props[0].nearestKeyIndex(times[i])-1].value,values[i],engineKey+' Bake retains exact endpoint');
}
props=[property(PVT.OneD,[0,1],[0,100])];
props[0].expression='previous';props[0].expressionEnabled=true;
props[0].valueAtTime=function() {this.expressionError='Mock expression error';return 0;};
assert.match(host.arkaGraphApplyExpression('invalid'),/^ERROR/);
assert.equal(props[0].expression,'previous');
assert.equal(props[0].expressionEnabled,true);
assert.equal(undoDepth,0,'All host undo groups closed');
checks+=14;

// Thousands of keys must not cause a linear walk at every rendered frame.
let keyReads=0;
near(runExpression(baseExpr,{time:1900.5,value:0,thisProperty:{numKeys:2048},key(i){keyReads++;return {time:i-1,value:i-1};}}),1900+expressionAt(baseExpr,0.5),'Large timeline segment lookup');
assert.ok(keyReads<30,'Binary segment lookup: '+keyReads+' key reads');
for(const config of [{x1:0,y1:0,x2:0,y2:0},{x1:1,y1:1,x2:1,y2:1}]) {
    for (const p of engine.Bezier.speedSample(20,config)) near(p.v,1/3.5,'Degenerate linear speed endpoints');
}

panel.AG = {state:{engine:'bezier',params:engine.createDefaultParams(),posterizeFps:12,previewTiming:{start:0.13,duration:1.74}},isLoopActive:()=>false};
load('src/canvas/samples.js');
const posterized=panel.AG.getSamples(240);
for(const point of posterized) {
    const absolute=0.13+point.t*1.74;
    near(point.v,expressionAt(panel.AG.buildCurrentExpression(),absolute,[0,1],[0.13,1.87]),'Posterize absolute time '+point.t);
}

// Reference snapshots stay pinned across edits and are reprojected into the
// current graph view without changing their stored curve parameters.
panel.AG.clone=value=>engine.clone(value);
panel.AG.currentSettings={features:{ghostEnabled:true}};
load('src/graph/engine.js');
load('src/features/settings.js');
load('src/canvas/transform.js');
load('src/graph/drag.js');
panel.AG.captureReferenceCurve();
const reference=panel.AG.state.referenceCurve;
const referenceJSON=JSON.stringify(reference);
panel.AG.state.params.bezier.x1=0.8;
panel.AG.captureReferenceCurve();
assert.equal(panel.AG.state.referenceCurve,reference,'Editing keeps the same reference snapshot');
assert.equal(JSON.stringify(reference),referenceJSON,'Editing does not mutate reference data');
panel.AG.state.params.bezier.mode='speed';
const speedGhost=panel.AG.getSnapshotSamples(reference,240);
const expectedGhost=engine.Bezier.speedSample(240,reference.params);
for(let i=0;i<speedGhost.length;i++) near(speedGhost[i].v,expectedGhost[i].v,'Reference speed projection '+i);
assert.equal(panel.AG.getSnapshotSamples(reference,240),speedGhost,'Reference samples reuse the frozen snapshot cache');
panel.AG.state.params.bezier.x2=0.2;
panel.AG.captureReferenceCurve();
assert.equal(panel.AG.getSnapshotSamples(reference,240),speedGhost,'Current edits cannot invalidate reference samples');
const applied=panel.AG.getCurrentSnapshot();
panel.AG.state.params.bezier.x1=0.3;
panel.AG.captureReferenceCurve(true,applied);
near(panel.AG.state.referenceCurve.params.x1,0.8,'Explicit baseline uses the applied snapshot');
applied.params.x1=0.1;
near(panel.AG.state.referenceCurve.params.x1,0.8,'Explicit baseline is detached from the caller');
panel.AG.scaleY=1;
panel.AG.inputSyncMap={bezier(){}};
for(const x of [0.001,0.15,0.42,0.75,0.999]) for(const index of [0,1]) {
    const p={x1:x,x2:x};
    const ui=panel.AG.speedHandleTime(index,p);
    assert.ok(index===0?ui<=0.5:ui>=0.5,'Speed handles remain in their own half');
    near(panel.AG.speedHandleParameter(index,ui),x,'Speed handle mapping roundtrip');
    panel.AG.state.dragging={type:'bezier',index};
    panel.AG.updateDraggedState({t:ui,v:0.4},{});
    near(panel.AG.state.params.bezier[index===0?'x1':'x2'],x,'Speed drag preserves the original control parameter');
    const slope=index===0?panel.AG.state.params.bezier.y1/x:(1-panel.AG.state.params.bezier.y2)/(1-x);
    near(slope,0.4*3.5,'Speed drag preserves the original slope calculation');
}
panel.AG.state.dragging=null;
panel.AG.currentSettings.features.ghostEnabled=false;
panel.AG.captureReferenceCurve();
assert.equal(panel.AG.state.referenceCurve,null,'Disabling ghost clears the reference');

// A frozen reference also needs a frozen projection, not only frozen samples.
panel.AG.dom={canvas:{width:600,height:400}};
panel.AG.dpr=()=>1;
const frozenSpeedView={mode:'speed',scaleY:0.4,speedMinY:-0.2};
const frozenValueView={mode:'value',scaleY:0.3,speedMinY:0};
for(const view of [frozenSpeedView,frozenValueView]) {
    const initial=panel.AG.toCanvas(0.37,1.8,view);
    for(const scale of [0.0005,0.02,1,4]) {
        panel.AG.scaleY=scale;panel.AG.speedMinY=-7;
        const projected=panel.AG.toCanvas(0.37,1.8,view);
        near(projected.x,initial.x,'Frozen reference X projection');
        near(projected.y,initial.y,'Frozen reference Y projection');
        const roundtrip=panel.AG.fromCanvas(projected.x,projected.y,view);
        near(roundtrip.t,0.37,'Frozen projection inverse time');
        near(roundtrip.v,1.8,'Frozen projection inverse value');
    }
}
panel.addEventListener=()=>{};
load('src/canvas/renderer.js');
// Speed fitting uses the actual visible range, including peaks below 1.
for (const params of [
    {x1:0.42,y1:0.42,x2:0.58,y2:0.58,mode:'speed'},
    {x1:0.999,y1:0,x2:0.36,y2:1,mode:'speed'},
    {x1:0.42,y1:-3,x2:0.58,y2:4,mode:'speed'}
]) {
    const saved=JSON.stringify(params);
    const view=panel.AG.getFittedSpeedViewport(params);
    assert.ok(Number.isFinite(view.scaleY) && view.scaleY>0,'Speed fit is finite and positive');
    const speeds=panel.ArkaGraphEngine.Bezier.speedSample(240,params);
    const ys=speeds.map(p=>panel.AG.toCanvas(p.t,p.v,view).y);
    assert.ok(Math.min(...ys)>=24 && Math.max(...ys)<=376,'Speed fit keeps the entire curve inside the plot');
    assert.ok((376-Math.min(...ys))/352>0.85,'Speed fit reaches near the plot top even for a low peak');
    assert.equal(JSON.stringify(params),saved,'Speed fitting never edits Bezier parameters');
}
panel.AG.currentSettings.features.ghostEnabled=true;
panel.AG.state.params.bezier={x1:0.8,y1:0,x2:0.2,y2:1,mode:'speed'};
panel.AG.scaleY=0.4;panel.AG.speedMinY=0;
panel.AG.captureReferenceCurve(true);
const pinnedViewSnapshot=panel.AG.state.referenceCurve;
const pinnedViewData=JSON.stringify(pinnedViewSnapshot);
const initialView=panel.AG.getReferenceViewport();
near(initialView.scaleY,0.4,'Reference captures its original display scale');
panel.AG.scaleY=0.0005;panel.AG.speedMinY=-3;
near(panel.AG.getReferenceViewport().scaleY,0.4,'Reference ignores active auto-fit');
panel.AG.zoomReferenceViewport(1.1);
near(panel.AG.getReferenceViewport().scaleY,0.44,'Explicit zoom updates reference view');
assert.equal(JSON.stringify(pinnedViewSnapshot),pinnedViewData,'Reference viewport cache never mutates snapshot data');
panel.AG.resetReferenceViewport();
const refPeak=Math.max(1,...panel.AG.getSnapshotSamples(pinnedViewSnapshot,240).map(p=>p.v));
near(panel.AG.getReferenceViewport().scaleY,1/(refPeak*1.06),'Explicit fit resets reference using its own curve');
near(panel.AG.scaleY,0.0005,'Fitting reference leaves active projection alone');
panel.AG.state.params.bezier.mode='value';
const valueView=panel.AG.getReferenceViewport();
near(valueView.scaleY,1,'Reference Value projection uses its own control range');
panel.AG.state.params.bezier.mode='speed';
near(panel.AG.getReferenceViewport().scaleY,1/(refPeak*1.06),'View switch preserves independent Speed projection');
panel.AG.currentSettings.features.ghostEnabled=false;
panel.AG.captureReferenceCurve();

// Preview-only text fixes must agree with the existing AE selector expressions.
load('src/presets/text-presets.js');
load('src/host/bridge.js');
load('src/text/text-preview.js');
load('host/text/text-expression-builders.jsx',host);
const textPreview=panel.ArkaGraphTextPreview;
for(const preset of Object.values(panel.TEXT_PRESETS).filter(p=>p.id!=='typewriterCursor')) {
    for(const out of [false,true]) {
        const code=out ? host.arkaGraphBuildOutAmountExpression('PHASE',preset.id,'POWER','DELAY') : host.arkaGraphBuildInAmountExpression('PHASE',preset.id,'POWER','DELAY');
        for(const power of [20,100,200]) for(const delay of [0,35,100]) for(const duration of [0.45,1.2]) {
            for(const index of [1,4]) for(const time of [-0.05,0,duration*0.17,duration*0.53,duration+0.1]) {
                const actual=runExpression(code,{
                    time,textIndex:index,textTotal:4,thisLayer:{inPoint:0,outPoint:duration},
                    marker:{numKeys:1,key(){return {comment:'PHASE',time:out?0:duration};}},
                    effect:name=>()=>name==='POWER'?power:delay,
                    seedRandom(){},random:(lo,hi)=>lo+(hi-lo)*0.37,
                });
                const clock=preset.id==='ransomSlap'?Math.floor(time*12)/12:time;
                const expected=textPreview.amount(preset.id,out,clock,duration,index,4,power,delay,0.37)*100;
                near(actual,[expected,expected,expected],'Text '+preset.id+' '+(out?'OUT':'IN')+' power='+power+' delay='+delay+' t='+time,1e-7);
            }
        }
    }
}
for(const out of [false,true]) for(const power of [20,100,200]) for(const delay of [0,35,100]) {
    const code=host.arkaGraphBuildScatterExplodeExpression('PHASE',out,'POWER','DELAY');
    for(const time of [-0.1,0,0.2,0.6,1.3]) {
        const actual=runExpression(code,{time,textIndex:2,textTotal:4,thisLayer:{inPoint:0,outPoint:1.2},
            marker:{numKeys:1,key(){return {comment:'PHASE',time:out?0:1.2};}},
            effect:name=>()=>name==='POWER'?power:delay,seedRandom(){},random:(lo,hi)=>lo+(hi-lo)*0.37});
        near(textPreview.scatterPosition({power,delay},out,time,1.2,2,[0.37,0.37,0.37,0.37]),actual,'Scatter position Power '+power);
    }
}
const trackingPreset=panel.TEXT_PRESETS.trackingSpread;
const payload=panel.AG.resolveTextAnimationPreset(trackingPreset,'both',null,{tracking:120,power:200,delay:0});
assert.equal(trackingPreset.animator.tracking,60,'Resolving preview leaves the source preset unchanged');
near(textPreview.trackingOffsets([60,60,60,60],0.35),[-31.5,-10.5,10.5,31.5],'Tracking before/after pair spacing');
near(textPreview.evaluate(payload,0,4).map(c=>c.tracking),[120,120,120,120],'Tracking entering');
near(textPreview.evaluate(payload,1.21,4).map(c=>c.tracking),[0,0,0,0],'Tracking settles to zero');
assert.ok(textPreview.evaluate(payload,2.7,4).some(c=>c.tracking>0),'Tracking animates again on OUT');
const low=panel.AG.resolveTextAnimationPreset(panel.TEXT_PRESETS.slideFade,'in','up',{power:20,delay:0});
const high=panel.AG.resolveTextAnimationPreset(panel.TEXT_PRESETS.slideFade,'in','up',{power:200,delay:0});
assert.ok(Math.abs(textPreview.evaluate(low,0.2,4)[0].y-textPreview.evaluate(high,0.2,4)[0].y)>10,'Power visibly changes the sampled motion');
const word=panel.AG.resolveTextAnimationPreset(panel.TEXT_PRESETS.brushSlam,'in',null,{});
const wordChars=textPreview.evaluate(word,0.15,4);
near(wordChars.map(c=>c.amountIn),Array(4).fill(wordChars[0].amountIn),'Word selector timing');

// Parse all panel and host scripts; JSX stays within ExtendScript's ES3 grammar.
const acorn = require('acorn');
function walk(dir) { return fs.readdirSync(path.join(root, dir), {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(dir+'/'+e.name) : [dir+'/'+e.name]); }
for (const file of walk('src').concat(walk('host')).filter(f => /\.(js|jsx)$/.test(f))) {
    acorn.parse(source(file).replace(/^\uFEFF/, ''), { ecmaVersion: file.endsWith('.jsx') ? 3 : 2018, allowReturnOutsideFunction: true });
    checks++;
}
checks += require('./text-split.cjs')();
checks += require('./graph-endpoints.cjs')();
checks += require('./anchor-point.cjs')();
checks += require('./typewriter.cjs')();
checks += require('./vault.cjs')();
checks += require('./sfx.cjs')();
checks += require('./updater.cjs')();
checks += require('./mockups.cjs')();
Promise.resolve(require('./icons.cjs')()).then(function (iconChecks) {
    checks += iconChecks;
    console.log('PASS: ' + checks + ' numeric parity and compatibility checks');
}).catch(function (err) {
    console.error(err && err.stack ? err.stack : String(err));
    process.exit(1);
});
