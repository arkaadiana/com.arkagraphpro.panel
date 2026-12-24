const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
module.exports=function runAnchorTests() {
    let checks=0,depth=0;const contexts=[],scripts=new Map();
    const clone=v=>JSON.parse(JSON.stringify(v));
    const add=(a,b)=>a.map((v,i)=>v+(b[i]||0));
    const sub=(a,b)=>a.map((v,i)=>v-(b[i]||0));
    const mul=(m,v)=>m.map(row=>row.reduce((sum,n,i)=>sum+n*(v[i]||0),0));
    const matrix=(a,b)=>a.map(row=>[0,1,2].map(j=>row.reduce((s,v,k)=>s+v*b[k][j],0)));
    function inverse(m) {
        const [[a,b,c],[d,e,f],[g,h,i]]=m,det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
        if(Math.abs(det)<1e-12) throw new Error('Singular parent transform');
        return [[e*i-f*h,c*h-b*i,b*f-c*e],[f*g-d*i,a*i-c*g,c*d-a*f],[d*h-e*g,b*g-a*h,a*e-b*d]].map(r=>r.map(n=>n/det));
    }
    function near(a,b,label,tolerance=1e-7) {
        if(Array.isArray(b)) {assert.equal(a.length,b.length,label);b.forEach((v,i)=>near(a[i],v,label,tolerance));}
        else {assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tolerance,label+': '+a+' != '+b);checks++;}
    }
    function evaluate(code,scope) {
        const index=depth++; if(!contexts[index]) contexts[index]=vm.createContext({});
        Object.assign(contexts[index],scope);
        if(!scripts.has(code)) scripts.set(code,new vm.Script(code));
        try {return scripts.get(code).runInContext(contexts[index]);} finally {depth--;}
    }
    const host=vm.createContext({JSON:{parse:JSON.parse}});
    const nativeArray=vm.runInContext('Array',host);
    const read=file=>fs.readFileSync(path.join(__dirname,'../'+file),'utf8');
    vm.runInContext(read('host/core/json.jsx'),host);
    vm.runInContext(read('host/core/anchor-point.jsx'),host);
    host.window=host;
    vm.runInContext(read('src/engines/core.js'),host);
    vm.runInContext(read('src/engines/elastic.js'),host);
    const graph=host.ArkaGraphEngine.Elastic.expression({amplitude:1.2,frequency:4,decay:6});
    function fixture(o={}) {
        const comp={time:0.73,selectedLayers:[],undo:0};
        const native=v=>o.nativePrecision?(Array.isArray(v)?v.map(Math.fround):Math.fround(v)):clone(v);
        function prop(layer,value,keys=[],spatial=false) {
            const p={base:clone(value),keys:clone(keys),expression:'',expressionEnabled:false,isSpatial:spatial,
                get numKeys(){return this.keys.length;},keyValue(k){const v=clone(this.keys[k-1].value);return Array.isArray(v)?nativeArray.from(v):v;},keyRoving(){return !!o.roving;},
                setValue(v){assert.equal(this.numKeys,0);if(!o.dropWrites)this.base=native(v);},setValueAtKey(k,v){if(!o.dropWrites)this.keys[k-1].value=native(v);},
                valueAtTime(t,pre) {
                    let v=clone(this.base);
                    if(this.keys.length) {
                        const first=this.keys[0],last=this.keys[this.keys.length-1],u=Math.max(0,Math.min(1,t/2));
                        v=typeof first.value==='number'?first.value+(last.value-first.value)*u:first.value.map((n,i)=>n+(last.value[i]-n)*u);
                    }
                    if(!pre&&this.expressionEnabled&&this.expression) v=evaluate(this.expression,scope(layer,t,v,this));
                    if(o.nativePosition3&&Array.isArray(v)&&Array.isArray(this.base)&&this.base.length===3&&v.length===2)v.push(0);
                    v=native(v);return typeof v==='number'?v:nativeArray.from(v);
                },get expressionError(){try{this.valueAtTime(comp.time,false);return '';}catch(e){return e.message;}}};
            return p;
        }
        function scope(layer,t,value,property) {return {time:t,value,thisProperty:{numKeys:property.numKeys},key:k=>({time:property.keys[k-1].time,value:property.keyValue(k)}),thisLayer:layer,hasParent:!!layer.parent,parent:layer.parent};}
        function layer(name,dim,parent=null) {
            const l={name,parent,threeDLayer:dim===3,width:1920,height:1080,locked:false,effects:[],dim};
            Object.defineProperty(l,'hasParent',{get(){return !!l.parent;}});
            Object.defineProperty(l,'selected',{get(){return comp.selectedLayers.includes(l);},set(value){if(value){if(!comp.selectedLayers.includes(l))comp.selectedLayers.push(l);}else comp.selectedLayers=comp.selectedLayers.filter(item=>item!==l);}});
            const anchor=[123.45,-26.75,19].slice(0,o.nativeAnchor3?3:dim),pos=[650.25,370.5,dim===3?47:0].slice(0,o.nativePosition3?3:dim);
            const keyValues=v=>o.animated?[{time:0,value:v,ease:'custom',tangent:[10,2,3]},{time:2,value:typeof v==='number'?v+21:v.map((n,i)=>n+(i===0?33:-17)),ease:'custom',tangent:[3,5,7]}]:[];
            l.anchor=prop(l,anchor,keyValues(anchor));l.position=prop(l,pos,keyValues(pos),true);
            const scale=(o.negative?[-67,129,83]:[67,129,83]).slice(0,dim),orientation=dim===3?[17,-29,12]:[0,0,0],rotation=dim===3?[23,11,37]:[0,0,37];
            l.scale=prop(l,scale,keyValues(scale));
            l.orientation=prop(l,orientation,dim===3?keyValues(orientation):[]);
            l.rotation=prop(l,rotation,dim===3?keyValues(rotation):(o.animated?[{time:0,value:[0,0,37]},{time:2,value:[0,0,58]}]:[]));
            if(o.expressions) {
                l.anchor.expression='// multiline source\nvar a=value;\n[a[0]+9,a[1]-7'+(anchor.length===3?',a[2]+3':'')+'];';l.anchor.expressionEnabled=true;
                l.position.expression='[915.25, 642.125'+(dim===3?',77.75':'')+'];';l.position.expressionEnabled=true;
            }
            if(o.graph) {l.position.expression=graph;l.position.expressionEnabled=true;}
            const followers=[];
            if(o.separated) {
                l.position.dimensionsSeparated=true;
                for(let a=0;a<dim;a++) {
                    const follower=prop(l,pos[a],keyValues(pos[a]));
                    if(o.expressions) {follower.expression=String([915.25,642.125,77.75][a]);follower.expressionEnabled=true;}
                    followers.push(follower);
                }
                l.position.getSeparationFollower=i=>followers[i];
            }
            l.followers=followers;
            l.positionValue=t=>o.separated?followers.map(p=>p.valueAtTime(t,false)):l.position.valueAtTime(t,false);
            Object.defineProperty(l,'anchorPoint',{get(){return l.anchor.valueAtTime(comp.time,false);}});
            if(o.dependent) {l.scale.expression='[100+thisLayer.anchorPoint[0],100'+(dim===3?',100':'')+'];';l.scale.expressionEnabled=true;}
            l.linear=t=>{
                const s=l.scale.valueAtTime(t,false),angles=[l.orientation.valueAtTime(t,false),l.rotation.valueAtTime(t,false)];
                let m=[[s[0]/100,0,0],[0,s[1]/100,0],[0,0,dim===3?s[2]/100:1]];
                for(const group of angles) for(let axis=0;axis<3;axis++) {
                    const a=group[axis]*Math.PI/180,c=Math.cos(a),si=Math.sin(a),i=(axis+1)%3,j=(axis+2)%3;
                    const r=[[1,0,0],[0,1,0],[0,0,1]];r[i][i]=c;r[i][j]=-si;r[j][i]=si;r[j][j]=c;m=matrix(r,m);
                }
                return m;
            };
            l.worldLinear=t=>l.parent?matrix(l.parent.worldLinear(t),l.linear(t)):l.linear(t);
            l.toWorld=(point,t=comp.time)=>{
                const local=add(mul(l.linear(t),sub(point,l.anchor.valueAtTime(t,false).slice(0,dim))),l.positionValue(t));
                return l.parent?l.parent.toWorld(local,t):local;
            };
            l.fromWorld=(point,t=comp.time)=>{
                const local=l.parent?l.parent.fromWorld(point,t):point;
                return add(mul(inverse(l.linear(t)),sub(local,l.positionValue(t))),l.anchor.valueAtTime(t,false).slice(0,dim));
            };
            // Native AE 26 returned an inverse scale for toWorldVec at 55%.
            // Point transforms remain consistent, including through a parent.
            l.toWorldVec=(v,t=comp.time)=>mul(o.reversedVectors?inverse(l.worldLinear(t)):l.worldLinear(t),v);
            l.fromWorldVec=(v,t=comp.time)=>mul(o.reversedVectors?l.worldLinear(t):inverse(l.worldLinear(t)),v);
            l.sourceRectAtTime=(t,extents)=>o.empty?{left:0,top:0,width:0,height:0}:
                {left:-37.25-(extents?7:0),top:-81.5-(extents?7:0),width:243.125+(extents?14:0),height:91.75+(extents?14:0)};
            const transform={property:name=>name==='ADBE Anchor Point'?l.anchor:name==='ADBE Position'?l.position:null};
            l.property=name=>name==='ADBE Transform Group'?transform:name==='ADBE Effect Parade'?{
                canAddProperty:()=>!o.noProbe,addProperty() {
                    const point=prop(l,[0,0,0]);const effect={property:()=>point,remove(){l.effects.splice(l.effects.indexOf(effect),1);if(o.deselectOnProbeRemoval)l.selected=false;}};l.effects.push(effect);return effect;
                }
            }:null;
            return l;
        }
        const parent=o.parented?layer('Parent',3):null;
        const selected=layer('Selected',o.threeD?3:2,parent);
        comp.selectedLayers=[selected];
        Object.assign(host,{arkaGraphGetActiveComposition:()=>comp,app:{beginUndoGroup(){comp.undo++;},endUndoGroup(){comp.undo--;}}});
        return {comp,selected,parent,apply:options=>host.arkaGraphApplyAnchor(JSON.stringify(options)),sync:options=>host.arkaGraphReadAnchor(JSON.stringify(options)),layer};
    }
    function data(l) {
        return [l.anchor,...(l.position.dimensionsSeparated?l.followers:[l.position])].map(p=>({base:clone(p.base),keys:clone(p.keys),expr:p.expression,enabled:p.expressionEnabled}));
    }
    const vertices=[[0,0,0],[1920,0,0],[1920,1080,0],[0,1080,0],[0,0,100]];
    for(const threeD of [false,true]) for(const separated of [false,true]) for(const parented of [false,true]) for(const negative of [false,true]) for(const animated of [false,true]) for(const expressions of [false,true]) {
        const f=fixture({threeD,separated,parented,negative,animated,expressions}),l=f.selected;
        for(const x of [0,50,100]) for(const y of [0,50,100]) {
            const previous=vertices.map(p=>l.toWorld(p)),metadata=data(l).map(p=>p.keys.map(k=>({time:k.time,ease:k.ease,tangent:k.tangent})));
            const oldZ=threeD?l.anchor.valueAtTime(f.comp.time,false)[2]:0;
            const result=JSON.parse(f.apply({x,y,preserve:true}));assert.equal(result.applied,1);assert.equal(result.skipped,0);
            const expected=[-37.25+243.125*x/100,-81.5+91.75*y/100];if(threeD)expected.push(oldZ);
            near(l.anchor.valueAtTime(f.comp.time,false),expected,'Exact content bounds target');
            vertices.forEach((p,i)=>near(l.toWorld(p),previous[i],'Current-frame world geometry is unchanged'));
            assert.deepEqual(data(l).map(p=>p.keys.map(k=>({time:k.time,ease:k.ease,tangent:k.tangent}))),metadata,'Animation timing/ease/tangents survive');
            assert.equal(l.effects.length,0);assert.equal(f.comp.undo,0);checks+=3;
        }
        if(expressions) for(const p of data(l)) if(p.expr.startsWith('// ARKAGRAPH_ANCHOR_V1:')) assert.ok(p.expr.length<2200,'Repeated anchor moves must not nest expression wrappers');
    }
    for(const options of [{units:'px',x:91.123456789,y:-287.987654321,keepZ:false,z:-13.6789},{units:'percent',bounds:'layer',x:25,y:75},{units:'percent',x:100,y:0,extents:true}]) {
        const f=fixture({threeD:true,parented:true}),before=vertices.map(p=>f.selected.toWorld(p));
        assert.equal(JSON.parse(f.apply(options)).applied,1);
        vertices.forEach((p,i)=>near(f.selected.toWorld(p),before[i],'PX/Z/layer/extents preserve geometry'));
        const read=JSON.parse(f.sync(options));near(read.anchor,f.selected.anchor.valueAtTime(f.comp.time,false),'Sync uses evaluated anchor');
        if(options.units==='px')near(read.anchor,[options.x,options.y,options.z],'Pixel precision and Z retained');
    }
    // Real AE can store a 3-value Anchor Point while threeDLayer is false.
    for(const separated of [false,true]) for(const expressions of [false,true]) for(const animated of [false,true]) {
        const f=fixture({nativeAnchor3:true,nativePosition3:true,separated,expressions,animated,parented:true}),l=f.selected;
        const before=vertices.map(p=>l.toWorld(p)),z=l.anchor.valueAtTime(f.comp.time,false)[2];
        assert.equal(JSON.parse(f.apply({x:0,y:100,keepZ:false,z:999})).applied,1);
        near(l.anchor.valueAtTime(f.comp.time,false),[-37.25,10.25,z],'2D native anchor keeps its third component');
        vertices.forEach((p,i)=>near(l.toWorld(p),before[i],'2D native anchor preserves geometry'));
        const synced=JSON.parse(f.sync({}));assert.equal(synced.dimensions,2);near(synced.anchor,[-37.25,10.25,z],'Sync accepts 3-value 2D anchor');
        assert.equal(l.effects.length,0);assert.equal(f.comp.undo,0);
    }
    // AE rounds native property and expression values; a 1e-7 comparison rejects
    // ordinary fractional targets such as 79% / 59.8% on a 1920 x 1080 solid.
    for(const threeD of [false,true]) for(const separated of [false,true]) for(const animated of [false,true]) for(const expressions of [false,true]) {
        const f=fixture({threeD,separated,animated,expressions,nativeAnchor3:true,nativePrecision:true,parented:true}),l=f.selected;
        for(const options of [{bounds:'layer',x:79,y:59.8},{units:'px',x:91.123456789,y:-287.987654321,keepZ:false,z:-13.6789}]) {
            const before=vertices.map(p=>l.toWorld(p));
            const response=f.apply(options);assert.ok(!response.startsWith('ERROR:'),response);
            assert.equal(JSON.parse(response).applied,1);
            near(l.anchor.valueAtTime(f.comp.time,false).slice(0,2),options.units==='px'?[options.x,options.y]:[1516.8,645.84],'Native precision accepts fractional coordinates',0.001);
            vertices.forEach((p,i)=>near(l.toWorld(p),before[i],'Native rounding preserves visual position',0.003));
            assert.equal(l.effects.length,0);assert.equal(f.comp.undo,0);checks+=3;
        }
    }
    for(const threeD of [false,true]) for(const parented of [false,true]) for(const separated of [false,true]) for(const expressions of [false,true]) {
        const f=fixture({threeD,parented,separated,expressions,animated:true,reversedVectors:true}),l=f.selected;
        const before=vertices.map(p=>l.toWorld(p));
        const response=f.apply({bounds:'layer',x:79,y:59.8});
        assert.ok(!response.startsWith('ERROR:'),response);
        assert.equal(JSON.parse(response).applied,1);
        vertices.forEach((p,i)=>near(l.toWorld(p),before[i],'Compensation uses native point transforms instead of inconsistent vector transforms'));
        assert.equal(l.effects.length,0);assert.equal(f.comp.undo,0);checks+=3;
    }
    for(const setup of [{dependent:true},{noProbe:true},{roving:true,animated:true},{dropWrites:true}]) {
        const f=fixture(setup),original=data(f.selected);
        assert.match(f.apply({x:0,y:100}),/^ERROR:/);assert.deepEqual(data(f.selected),original,'Failed relocation rolls back all property changes');
        assert.equal(f.selected.effects.length,0);assert.equal(f.comp.undo,0);checks+=4;
    }
    const empty=fixture({empty:true});assert.equal(JSON.parse(empty.apply({units:'px',x:0,y:0})).applied,1);
    const noComp=fixture();noComp.comp.selectedLayers=[];assert.match(noComp.apply({x:0,y:0}),/^ERROR:/);assert.equal(noComp.comp.undo,0);
    const multi=fixture(),locked=multi.layer('Locked',2);locked.locked=true;multi.comp.selectedLayers.push(locked);
    const result=JSON.parse(multi.apply({x:50,y:50}));assert.equal(result.applied,1);assert.equal(result.skipped,1);assert.match(result.messages[0],/Locked/);
    const readOnly=fixture();readOnly.selected.locked=true;readOnly.selected.name='Locked\n"solid"';
    assert.equal(JSON.parse(readOnly.sync({})).name,readOnly.selected.name,'Sync can read locked layers and JSON-escaped names');checks++;
    const retained=fixture({separated:true,deselectOnProbeRemoval:true}),second=retained.layer('Second',2);
    retained.comp.selectedLayers.push(second);
    assert.equal(JSON.parse(retained.apply({bounds:'layer',x:79,y:59.8})).applied,2);
    assert.deepEqual(retained.comp.selectedLayers,[retained.selected,second],'Probe cleanup retains every selected layer');
    assert.equal(JSON.parse(retained.sync({})).count,2,'Sync still reads the selection after native effect cleanup');checks+=3;
    const invalid=fixture(),original=data(invalid.selected);assert.match(invalid.apply({x:'invalid',y:50}),/^ERROR:/);assert.deepEqual(data(invalid.selected),original);
    const free=fixture(),position=data(free.selected)[1];assert.equal(JSON.parse(free.apply({x:0,y:0,preserve:false})).applied,1);assert.deepEqual(data(free.selected)[1],position);
    const graphed=fixture({graph:true,animated:true,threeD:true,parented:true}),world=vertices.map(p=>graphed.selected.toWorld(p));
    assert.equal(JSON.parse(graphed.apply({x:0,y:100})).applied,1);
    assert.equal(graphed.selected.position.expression,graph,'Key-based graph expressions stay intact');
    graphed.selected.position.expression=graph;
    vertices.forEach((p,i)=>near(graphed.selected.toWorld(p),world[i],'Reapplying a graph uses compensated key values'));
    // Auto bounds switching tests: Text & Shape -> content (with layer fallback when empty);
    // Footage/Solid/Null -> layer; Mixed selection resolves each layer independently.
    const autoText = fixture();
    autoText.selected.matchName = 'ADBE Text Layer';
    const syncText = JSON.parse(autoText.sync({ bounds: 'auto' }));
    assert.equal(syncText.resolvedBounds, 'content');
    assert.equal(JSON.parse(autoText.apply({ bounds: 'auto', x: 50, y: 50 })).applied, 1);
    near(autoText.selected.anchor.valueAtTime(autoText.comp.time, false), [-37.25 + 243.125 / 2, -81.5 + 91.75 / 2], 'Auto bounds uses content for Text layer');

    const autoShape = fixture();
    autoShape.selected.matchName = 'ADBE Vector Layer';
    assert.equal(JSON.parse(autoShape.sync({ bounds: 'auto' })).resolvedBounds, 'content');
    checks++;

    const autoEmptyText = fixture({ empty: true });
    autoEmptyText.selected.matchName = 'ADBE Text Layer';
    const syncEmptyText = JSON.parse(autoEmptyText.sync({ bounds: 'auto' }));
    assert.equal(syncEmptyText.resolvedBounds, 'layer');
    assert.equal(JSON.parse(autoEmptyText.apply({ bounds: 'auto', x: 50, y: 50 })).applied, 1);
    near(autoEmptyText.selected.anchor.valueAtTime(autoEmptyText.comp.time, false), [960, 540], 'Auto bounds falls back to layer for empty Text layer');

    const autoFootage = fixture();
    autoFootage.selected.matchName = 'ADBE AV Layer';
    const syncFootage = JSON.parse(autoFootage.sync({ bounds: 'auto' }));
    assert.equal(syncFootage.resolvedBounds, 'layer');
    assert.equal(JSON.parse(autoFootage.apply({ bounds: 'auto', x: 50, y: 50 })).applied, 1);
    near(autoFootage.selected.anchor.valueAtTime(autoFootage.comp.time, false), [960, 540], 'Auto bounds uses layer for Footage/Solid');

    const autoNull = fixture({ empty: true });
    autoNull.selected.nullLayer = true;
    autoNull.selected.width = 100;
    autoNull.selected.height = 100;
    const syncNull = JSON.parse(autoNull.sync({ bounds: 'auto' }));
    assert.equal(syncNull.resolvedBounds, 'layer');
    assert.equal(JSON.parse(autoNull.apply({ bounds: 'auto', x: 50, y: 50 })).applied, 1);
    near(autoNull.selected.anchor.valueAtTime(autoNull.comp.time, false), [50, 50], 'Auto bounds uses layer for Null layer');

    const autoMixed = fixture();
    autoMixed.selected.matchName = 'ADBE Text Layer';
    const mixedNull = autoMixed.layer('Null', 2);
    mixedNull.nullLayer = true;
    mixedNull.width = 100;
    mixedNull.height = 100;
    mixedNull.sourceRectAtTime = () => ({ left: 0, top: 0, width: 0, height: 0 });
    autoMixed.comp.selectedLayers.push(mixedNull);
    const mixedRes = JSON.parse(autoMixed.apply({ bounds: 'auto', x: 50, y: 50 }));
    assert.equal(mixedRes.applied, 2);
    assert.equal(mixedRes.skipped, 0);
    near(autoMixed.selected.anchor.valueAtTime(autoMixed.comp.time, false), [-37.25 + 243.125 / 2, -81.5 + 91.75 / 2], 'Mixed selection Text centers to content bounds');
    near(mixedNull.anchor.valueAtTime(autoMixed.comp.time, false), [50, 50], 'Mixed selection Null centers to layer bounds');

    return checks+14;
};
if(require.main===module)console.log('PASS: '+module.exports()+' anchor geometry and recovery checks');
