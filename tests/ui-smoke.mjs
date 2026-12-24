// Run with Deno: deno run --allow-read --allow-write --allow-net=127.0.0.1 --allow-run tests/ui-smoke.mjs
// Uses an isolated headless Chrome profile; never attaches to the user's browser.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, '.tmp');
await Deno.mkdir(output, { recursive: true });
const server = Deno.serve({ hostname: '127.0.0.1', port: 8777, onListen() {} }, async request => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url).pathname));
    if (!file.startsWith(root + path.sep)) return new Response('Forbidden', { status: 403 });
    try {
        const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' };
        return new Response(await Deno.readFile(file), { headers: { 'content-type': types[path.extname(file)] || 'application/octet-stream' } });
    } catch { return new Response('Not found', { status: 404 }); }
});
const browser = new Deno.Command('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', {
    args: ['--headless=new', '--disable-gpu', '--disable-extensions', '--no-first-run', '--no-default-browser-check',
        '--disable-background-networking', '--remote-debugging-port=9223',
        '--user-data-dir=' + path.join(output, 'ui-profile'), 'about:blank'],
    stdout: 'null', stderr: 'null',
}).spawn();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
    let pages;
    for (let i = 0; i < 100; i++) {
        try { pages = await (await fetch('http://127.0.0.1:9223/json')).json(); if (pages.length) break; } catch {}
        await sleep(100);
    }
    if (!pages?.length) throw new Error('Isolated Chrome failed to start');
    socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let id = 0;
    const pending = new Map();
    const errors = [];
    socket.onmessage = event => {
        const result = JSON.parse(event.data);
        if (result.id) { const p = pending.get(result.id); if (p) { pending.delete(result.id); result.error ? p.reject(result.error) : p.resolve(result.result); } }
        if (result.method === 'Runtime.exceptionThrown') errors.push(result.params.exceptionDetails.exception?.description || result.params.exceptionDetails.text);
    };
    function cdp(method, params = {}) {
        return new Promise((resolve, reject) => { const seq = ++id; pending.set(seq, {resolve, reject}); socket.send(JSON.stringify({id: seq, method, params})); });
    }
    async function evaluate(expression) {
        const result = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
        return result.result.value;
    }
    await cdp('Runtime.enable');
    await cdp('Page.enable');
    await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
    await cdp('Network.enable');
    await cdp('Network.setBlockedURLs', { urls: ['https://*'] });
    let checks = 0;
    const entries=Deno.args.includes('--source-only') ? ['src'] : ['src','dist'];
    for (const entry of entries) {
        await cdp('Page.navigate', { url: 'http://127.0.0.1:8777/' + entry + '/index.html' });
        for (let i = 0; i < 100; i++) {
            if (await evaluate('!!(window.AG && AG.settingsPanel && AG.presetManager)')) break;
            await sleep(100);
        }
        if (!await evaluate('!!(window.AG && AG.presetManager)')) throw new Error(entry + ' did not initialize');
        for (const [width, height, dpr] of [[240,400,1], [288,448,1.25], [360,700,1], [480,500,1.5], [800,500,2], [1000,900,2]]) {
            await cdp('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: dpr, mobile:false});
            for (const view of ['graph', 'text', 'shake', 'fxcut']) {
                await evaluate(`document.querySelector('[data-view="${view}"]').click()`);
                await sleep(120);
                const layout = await evaluate(`(() => {
                    const view = document.getElementById('view-${view}-container');
                    const button = document.getElementById('${ {graph:'btn-apply',text:'btn-apply-text',shake:'shake-btn-apply',fxcut:'btn-apply-fxcut'}[view]}');
                    const r = button.getBoundingClientRect();
                    return { horizontal: document.documentElement.scrollWidth > innerWidth,
                        view: {client: view.clientHeight, scroll: view.scrollHeight},
                        action: {top:r.top,bottom:r.bottom,width:r.width}, height:innerHeight };
                })()`);
                if (layout.horizontal || layout.action.width <= 0 || layout.action.top < 0 || layout.action.bottom > height) {
                    throw new Error(entry + ' ' + width+'x'+height+' '+view+' layout: '+JSON.stringify(layout));
                }
                checks++;
            }
            await evaluate(`document.querySelector('[data-view="graph"]').click(); AG.state.params.bezier.y1=-3; AG.state.params.bezier.y2=4; AG.state.manualZoom=false; AG.draw();`);
            await sleep(80);
            const canvas = await evaluate(`(() => {
                const c=AG.dom.canvas, r=c.getBoundingClientRect();
                const points=[AG.toCanvas(0.42,-3),AG.toCanvas(0.58,4)];
                return {width:c.width,height:c.height,cssWidth:r.width,cssHeight:r.height,
                    inside:points.every(p=>p.y>=0 && p.y<=c.height),
                    inverse:AG.fromCanvas(points[0].x,points[0].y).v};
            })()`);
            if (!canvas.inside || Math.abs(canvas.inverse+3)>1e-8 || Math.abs(canvas.width-canvas.cssWidth*dpr)>1) throw new Error('Canvas fit/DPR: '+JSON.stringify(canvas));
            checks++;
            await evaluate(`AG.state.params.bezier.mode='speed'; AG.state.manualZoom=false; AG.draw()`);
            await sleep(80);
            const speed = await evaluate(`(() => {
                const s=AG.getBezierSpeeds(AG.state.params.bezier);
                const a=AG.toCanvas(AG.speedHandleTime(0,AG.state.params.bezier),s.s1), b=AG.toCanvas(AG.speedHandleTime(1,AG.state.params.bezier),s.s2);
                return [a,b].every(p=>p.y>=0 && p.y<=AG.dom.canvas.height) && Math.abs(AG.fromCanvas(a.x,a.y).v-s.s1)<1e-8;
            })()`);
            if (!speed) throw new Error('Speed graph negative Y fit at '+width+'x'+height);
            await evaluate(`AG.state.params.bezier.mode='value'`);
            checks++;
        }
        for (const [width,height] of [[480,1100],[360,700],[240,400]]) {
            await cdp('Emulation.setDeviceMetricsOverride', {width,height,deviceScaleFactor:1,mobile:false});
            const engineLayout=await evaluate(`(async () => {
                document.querySelector('[data-view="graph"]').click();
                const scroll=document.getElementById('graph-scroll-content'),rows=[];
                function rect(id){const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};}
                for(const key of ['bezier','elastic','bounce','steps','wave','custom']) {
                    document.querySelector('[data-engine="'+key+'"]').click();scroll.scrollTop=0;
                    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
                    rows.push({engine:key,nav:rect('engine-tabs'),canvas:rect('canvas-container'),bake:rect('bake-row')});
                }
                const before=rect('engine-tabs');scroll.scrollTop=120;
                await new Promise(requestAnimationFrame);
                const pinned=Math.abs(before.y-rect('engine-tabs').y)<0.5;
                scroll.scrollTop=0;
                const reference=rows[0];
                const stable=rows.every(r=>['x','y','width','height'].every(k=>Math.abs(r.nav[k]-reference.nav[k])<0.5&&Math.abs(r.canvas[k]-reference.canvas[k])<0.5)&&Math.abs(r.bake.y-reference.bake.y)<0.5);
                const toggle=document.getElementById('graph-controls-toggle'),expanded=rect('params-section').height;
                toggle.click();
                const collapsed=rect('params-section').height<expanded-20 && toggle.getAttribute('aria-expanded')==='false';
                const collapsedPositions=[];
                for(const key of ['steps','wave','bounce','bezier']) {
                    document.querySelector('[data-engine="'+key+'"]').click();scroll.scrollTop=0;
                    await new Promise(requestAnimationFrame);
                    collapsedPositions.push(rect('bake-row').y);
                }
                const collapsedStable=collapsedPositions.every(y=>Math.abs(y-collapsedPositions[0])<0.5);
                toggle.click();
                const restored=toggle.getAttribute('aria-expanded')==='true' && Math.abs(rect('params-section').height-expanded)<0.5;
                AG.state.params.bezier.mode='speed';AG.syncCurrentInputs();
                document.querySelector('[data-engine="wave"]').click();
                const label=document.querySelector('#canvas-header .section-label').textContent==='VALUE_GRAPH';
                return {stable,pinned,collapsed,collapsedStable,restored,label,rows};
            })()`);
            if(['stable','pinned','collapsed','collapsedStable','restored','label'].some(k=>!engineLayout[k])) throw new Error(entry+' '+width+'x'+height+' engine layout: '+JSON.stringify(engineLayout));
            checks+=6;
        }
        await cdp('Emulation.setDeviceMetricsOverride', {width:360,height:700,deviceScaleFactor:1,mobile:false});
        const anchorChecks=await evaluate(`(async () => {
            const previous=AG.csInterface, calls=[],presets=JSON.stringify(ArkaGraphStorageHelper.read(['presets'],{}));
            const el=id=>document.getElementById('anchor-'+id),frame=()=>new Promise(requestAnimationFrame),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
            let release=null,readRelease=null,hold=false,holdRead=false,failure=false,hotload=false,reads=0;
            let readData={name:'Center text',count:2,dimensions:3,anchor:[120.125,-40.75,12.5],percent:[50.03125,19.25],bounds:{left:-80,top:-60,width:400,height:100}};
            AG.csInterface={getSystemPath(){return '';},evalScript(code,callback){
                hotload=hotload||code.includes('/host/core/anchor-point.jsx');
                const read=code.lastIndexOf(AG.hostMethods.readAnchor+'('),apply=code.lastIndexOf(AG.hostMethods.applyAnchor+'(');
                const offset=Math.max(read,apply),name=apply>read?AG.hostMethods.applyAnchor:AG.hostMethods.readAnchor;
                if(offset<0){callback('24');return;}
                const args=JSON.parse('['+code.slice(offset+name.length+1,-2)+']'),payload=JSON.parse(args[0]);
                if(apply>read){
                    calls.push(payload);
                    const reply=result=>{
                        if(!result.startsWith('ERROR:')) {
                            const r=readData.bounds;
                            readData.anchor=[payload.units==='px'?payload.x:r.left+r.width*payload.x/100,payload.units==='px'?payload.y:r.top+r.height*payload.y/100,payload.keepZ?readData.anchor[2]:payload.z];
                            readData.percent=[(readData.anchor[0]-r.left)/r.width*100,(readData.anchor[1]-r.top)/r.height*100];
                        }
                        callback(result);
                    };
                    if(hold){release=reply;return;}
                    reply(failure?'ERROR: Test compensation rejected':JSON.stringify({applied:2,skipped:0,messages:[]}));
                } else {reads++;if(holdRead){readRelease=()=>callback(JSON.stringify(readData));return;}callback(JSON.stringify(readData));}
            }};
            try {
                if(el('tool-toggle').getAttribute('aria-expanded')!=='true')el('tool-toggle').click();
                await frame();
                const shown=!document.getElementById('anchor-panel').classList.contains('hidden');
                el('sync').click();await frame();
                const sync=Number(el('x-number').value)===50.03125&&Number(el('y-number').value)===19.25&&Number(el('z-number').value)===12.5;
                document.querySelector('[data-anchor-x="100"][data-anchor-y="100"]').click();await frame();
                const grid=calls.length===1&&calls[0].x===100&&calls[0].y===100&&calls[0].preserve&&calls[0].keepZ;
                el('x').value='23.4';el('x').dispatchEvent(new Event('input',{bubbles:true}));
                el('y-number').value='79.123456789';el('y-number').dispatchEvent(new Event('input',{bubbles:true}));
                await wait(120);
                const live=calls.length===2&&calls[1].x===23.4&&calls[1].y===79.123456789&&Number(el('x-number').value)===23.4;
                el('apply').click();await frame();
                const precise=calls[calls.length-1].x===23.4&&calls[calls.length-1].y===79.123456789;
                el('units').value='px';el('units').dispatchEvent(new Event('change',{bubbles:true}));
                await frame();
                const converted=Math.abs(Number(el('x-number').value)-13.6)<1e-9;
                el('x-number').value='-123.987654321';el('x-number').dispatchEvent(new Event('input',{bubbles:true}));
                el('keep-z').checked=false;el('keep-z').dispatchEvent(new Event('change',{bubbles:true}));
                el('z-number').value='-17.123456789';el('z-number').dispatchEvent(new Event('input',{bubbles:true}));
                el('extents').checked=true;el('extents').dispatchEvent(new Event('change',{bubbles:true}));
                el('bounds').value='layer';el('bounds').dispatchEvent(new Event('change',{bubbles:true}));
                await frame();el('apply').click();await frame();
                const last=calls[calls.length-1];
                const xyz=last.units==='px'&&last.x===-123.987654321&&last.z===-17.123456789&&!last.keepZ&&last.extents&&last.bounds==='layer';
                const stored=ArkaGraphStorageHelper.read(['tools','anchor'],{});
                const storage=stored.x===-123.987654321&&stored.open&&JSON.stringify(ArkaGraphStorageHelper.read(['presets'],{}))===presets;
                hold=true;el('apply').click();const count=calls.length;
                el('x-number').value='-42.125';el('x-number').dispatchEvent(new Event('input',{bubbles:true}));
                el('x-number').value='-41.25';el('x-number').dispatchEvent(new Event('input',{bubbles:true}));await wait(120);
                const serialized=calls.length===count&&el('apply').disabled&&!el('x-number').disabled&&!el('x').disabled&&!!release;
                hold=false;release(JSON.stringify({applied:2,skipped:0,messages:[]}));await frame();
                const queued=calls.length===count+1&&calls[calls.length-1].x===-41.25&&!el('apply').disabled;
                holdRead=true;el('sync').click();
                el('x-number').value='-31.125';el('x-number').dispatchEvent(new Event('input',{bubbles:true}));
                holdRead=false;readRelease();await wait(120);
                const stale=calls[calls.length-1].x===-31.125&&Number(el('x-number').value)===-31.125;
                readData.anchor=[222.25,19.75,-5.5];readData.percent=[75.5625,79.75];
                await wait(750);
                const autoSync=Number(el('x-number').value)===222.25&&Number(el('y-number').value)===19.75&&Number(el('z-number').value)===-5.5;
                el('x-number').focus();el('x-number').value='-';el('x-number').dispatchEvent(new Event('input',{bubbles:true}));
                const beforeInvalid=calls.length,readsBefore=reads;await wait(750);
                const draft=el('x-number').value==='-'&&calls.length===beforeInvalid&&reads===readsBefore;
                if(!draft)throw new Error('Anchor draft: '+JSON.stringify({value:el('x-number').value,calls:calls.length,beforeInvalid,reads,readsBefore,active:document.activeElement.id,focus:document.hasFocus()}));
                el('x-number').value='59,8';el('x-number').dispatchEvent(new Event('input',{bubbles:true}));await wait(120);
                const comma=calls[calls.length-1].x===59.8&&el('x-number').value==='59,8';
                el('x-number').blur();
                failure=true;el('apply').click();await frame();
                const error=!el('status')&&AG.dom.status.classList.contains('err')&&AG.dom.status.textContent.includes('compensation rejected')&&!el('apply').disabled;
                failure=false;
                el('tool-toggle').click();
                const hidden=document.getElementById('anchor-panel').classList.contains('hidden')&&el('tool-toggle').getAttribute('aria-expanded')==='false';
                el('tool-toggle').click();await frame();el('reset').click();await frame();
                const reset=calls[calls.length-1].units==='percent'&&calls[calls.length-1].x===50&&calls[calls.length-1].y===50;
                el('preserve').checked=true;el('preserve').dispatchEvent(new Event('change',{bubbles:true}));
                el('extents').checked=false;el('extents').dispatchEvent(new Event('change',{bubbles:true}));
                el('bounds').value='content';el('bounds').dispatchEvent(new Event('change',{bubbles:true}));
                await frame();el('reset').click();await frame();AG.setStatus('READY','');
                return {shown,sync,grid,live,precise,converted,xyz,serialized,queued,stale,autoSync,draft,comma,error,storage,hidden,hotload,reset};
            }finally{AG.csInterface=previous;}
        })()`);
        if(Object.values(anchorChecks).some(v=>!v))throw new Error('Anchor panel: '+JSON.stringify(anchorChecks));
        checks+=Object.keys(anchorChecks).length;
        for(const [width,height] of [[240,400],[360,700],[480,900]]) {
            await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await sleep(100);
            const layout=await evaluate(`(() => {
                const p=document.getElementById('anchor-panel'),r=p.getBoundingClientRect(),toggle=document.getElementById('anchor-tool-toggle').getBoundingClientRect();
                const scroll=document.getElementById('graph-scroll-content'),view=scroll.getBoundingClientRect(),button=document.getElementById('anchor-apply');
                if(button.getBoundingClientRect().bottom>view.bottom)scroll.scrollTop+=button.getBoundingClientRect().bottom-view.bottom+4;
                const action=button.getBoundingClientRect(),reachable=action.top>=view.top&&action.bottom<=view.bottom;
                scroll.scrollTop=0;
                return {overflow:p.scrollWidth>p.clientWidth||document.documentElement.scrollWidth>innerWidth,inside:r.x>=0&&r.right<=innerWidth,nav:toggle.y>=0&&toggle.bottom<innerHeight,reachable};
            })()`);
            if(layout.overflow||!layout.inside||!layout.nav||!layout.reachable)throw new Error('Anchor responsive: '+JSON.stringify(layout));checks++;
        }
        const anchorShot=await cdp('Page.captureScreenshot',{format:'png'});
        await Deno.writeFile(path.join(output,entry+'-anchor-panel.png'),Uint8Array.from(atob(anchorShot.data),c=>c.charCodeAt(0)));
        await evaluate(`document.getElementById('anchor-tool-toggle').click();`);
        await cdp('Emulation.setDeviceMetricsOverride', {width:360,height:700,deviceScaleFactor:1,mobile:false});
        const referenceChecks = await evaluate(`(async () => {
            document.querySelector('[data-view="graph"]').click();
            window.__previousGhost=AG.currentSettings.features.ghostEnabled;
            AG.currentSettings.features.ghostEnabled=true;
            AG.setEngine('bezier'); AG.resetCurrentEngine();
            Object.assign(AG.state.params.bezier,{x1:0.85,y1:0,x2:0.15,y2:1,mode:'value'});
            AG.captureReferenceCurve(true);
            const reference=AG.state.referenceCurve, saved=JSON.stringify(reference);
            document.querySelector('[data-bmode="speed"]').click();
            const mode=reference.params.mode==='value' && AG.getSnapshotSamples(reference,240).length===240;
            const equal=JSON.stringify(AG.getSamples(240))===JSON.stringify(AG.getSnapshotSamples(reference,240));
            Object.assign(AG.state.params.bezier,{x1:0.4,x2:0.6}); AG.renderGraph();
            const scale=AG.scaleY;
            const canvas=AG.dom.canvas;
            await new Promise(requestAnimationFrame);
            function ghostPath() {
                const ctx=AG.ctx,move=ctx.moveTo,line=ctx.lineTo,begin=ctx.beginPath,stroke=ctx.stroke;
                let path=[],points=[];
                ctx.beginPath=function(){path=[];return begin.call(this);};
                ctx.moveTo=function(x,y){path.push([x,y]);return move.call(this,x,y);};
                ctx.lineTo=function(x,y){path.push([x,y]);return line.call(this,x,y);};
                ctx.stroke=function(){
                    const dash=ctx.getLineDash();
                    if(dash.length===2 && dash[0]===6*AG.dpr() && dash[1]===4*AG.dpr()) points=path.slice();
                    return stroke.call(this);
                };
                try { AG.renderGraph(); }
                finally { ctx.moveTo=move;ctx.lineTo=line;ctx.beginPath=begin;ctx.stroke=stroke; }
                if(points.length!==240) throw new Error('Ghost path was not captured: '+points.length);
                return JSON.stringify(points);
            }
            const frozenPath=ghostPath();
            function pointer(point,detail) {
                const r=canvas.getBoundingClientRect();
                return {bubbles:true,button:0,detail:detail||1,clientX:r.left+point.x/canvas.width*r.width,clientY:r.top+point.y/canvas.height*r.height};
            }
            async function drag(index,target,hold) {
                AG.renderGraph();
                const speed=AG.getBezierSpeeds(AG.state.params.bezier);
                const v=index===0?speed.s1:speed.s2;
                const p=AG.toCanvas(AG.speedHandleTime(index,AG.state.params.bezier),v);
                const hit=AG.hitTest(p.x,p.y);
                canvas.dispatchEvent(new MouseEvent('mousedown',pointer(p)));
                document.dispatchEvent(new MouseEvent('mousemove',pointer(AG.toCanvas(target,v))));
                await new Promise(requestAnimationFrame);
                if(!hold) {
                    document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
                    await new Promise(requestAnimationFrame);
                }
                return hit && hit.index===index;
            }
            const first=await drag(0,0.25);
            const second=await drag(1,0.7);
            const pinned=reference===AG.state.referenceCurve && JSON.stringify(reference)===saved;
            const stableEarly=ghostPath()===frozenPath;
            await drag(0,0.95); await drag(1,0.05,true);
            const stableHeld=ghostPath()===frozenPath;
            const autoHeld=!!AG.state.dragging && AG.scaleY<scale*0.1;
            document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
            await new Promise(requestAnimationFrame);
            const stableReleased=ghostPath()===frozenPath;
            const left=AG.speedHandleTime(0,AG.state.params.bezier),right=AG.speedHandleTime(1,AG.state.params.bezier);
            const limits=left<=0.5 && right>=0.5 && right-left<0.002;
            const center=AG.toCanvas(0.5,0),delta=AG.dpr();
            const nearLeft=AG.hitTest(center.x-delta,center.y),nearRight=AG.hitTest(center.x+delta,center.y);
            const selectBoth=nearLeft && nearLeft.index===0 && nearRight && nearRight.index===1;
            canvas.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,ctrlKey:true,deltaY:100}));
            await new Promise(requestAnimationFrame);
            const explicitZoom=ghostPath()!==frozenPath;
            canvas.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
            const explicitFit=ghostPath()===frozenPath && !AG.state.manualZoom;
            const toolsVisible=!document.getElementById('canvas-speed-tools').classList.contains('hidden');
            const fittedScale=AG.scaleY;
            document.getElementById('btn-speed-zoom-in').click();
            await new Promise(requestAnimationFrame);
            const buttonZoomIn=AG.scaleY>fittedScale && AG.state.manualZoom && ghostPath()===frozenPath;
            document.getElementById('btn-speed-zoom-out').click();
            await new Promise(requestAnimationFrame);
            const buttonZoomOut=Math.abs(AG.scaleY-fittedScale)<1e-10 && ghostPath()===frozenPath;
            AG.scaleY=0.0001;
            document.getElementById('btn-speed-fit').click();
            await new Promise(requestAnimationFrame);
            const buttonFit=Math.abs(AG.scaleY-fittedScale)<1e-10 && !AG.state.manualZoom && ghostPath()===frozenPath;
            const cleanOverlay=!document.getElementById('canvas-reference-hint');
            Object.assign(AG.state.params.bezier,{x1:0.8,x2:0.2});
            const expression=AG.buildCurrentExpression();
            AG.renderGraph();
            const math=AG.buildCurrentExpression()===expression;
            const previous=AG.csInterface;
            let release;
            try {
                AG.csInterface={getSystemPath(){return '';},evalScript(code,callback){release=callback;}};
                const applying=AG.applyToSelected();
                Object.assign(AG.state.params.bezier,{x1:0.72,x2:0.28});
                if (!release) throw new Error('Apply mock did not start');
                release('OK'); await applying;
            } finally { AG.csInterface=previous; }
            const applied=AG.state.referenceCurve.params.x1===0.8 && AG.state.referenceCurve.params.x2===0.2 && AG.state.params.bezier.x1===0.72;
            AG.syncCurrentInputs();
            AG.renderGraph();
            return {mode,equal,first,second,pinned,stableEarly,stableHeld,autoHeld,stableReleased,explicitZoom,explicitFit,toolsVisible,buttonZoomIn,buttonZoomOut,buttonFit,cleanOverlay,limits,selectBoth,math,applied};
        })()`);
        if (Object.values(referenceChecks).some(value=>!value)) throw new Error('Speed reference/handles: '+JSON.stringify(referenceChecks));
        checks+=Object.keys(referenceChecks).length;
        const referenceShot=await cdp('Page.captureScreenshot',{format:'png'});
        await Deno.writeFile(path.join(output,entry+'-speed-reference.png'),Uint8Array.from(atob(referenceShot.data),c=>c.charCodeAt(0)));
        await evaluate(`AG.currentSettings.features.ghostEnabled=window.__previousGhost; AG.state.referenceCurve=null; AG.resetCurrentEngine();`);
        const speedApplyZoom = await evaluate(`(async () => {
            document.querySelector('[data-view="graph"]').click();
            AG.setEngine('bezier');
            Object.assign(AG.state.params.bezier,{x1:0.999,y1:0,x2:0.36,y2:1,mode:'speed'});
            AG.state.posterizeFps=0; AG.state.manualZoom=true; AG.scaleY=0.003;
            AG.syncCurrentInputs(); AG.renderGraph();
            const params=JSON.stringify(AG.state.params.bezier), expression=AG.buildCurrentExpression();
            function coverage() {
                const points=AG.getSamples(240).map(p=>AG.toCanvas(p.t,p.v).y);
                return (Math.max(...points)-Math.min(...points))/(AG.dom.canvas.height-48*AG.dpr());
            }
            const before=coverage();
            const previous=AG.csInterface;
            let failedKeepsZoom,expressionFit,bakeFit;
            try {
                AG.csInterface={getSystemPath(){return '';},evalScript(code,callback){callback('ERROR: test target unavailable');}};
                await AG.applyToSelected();
                failedKeepsZoom=AG.state.manualZoom && AG.scaleY===0.003;
                AG.csInterface={getSystemPath(){return '';},evalScript(code,callback){callback('OK');}};
                await AG.applyToSelected();
                AG.state.posterizeFps=12; AG.state.manualZoom=true; AG.scaleY=0.003;
                await AG.applyToSelected(); AG.renderGraph();
                expressionFit=coverage()>0.8 && !AG.state.manualZoom;
                AG.state.posterizeFps=0; AG.state.manualZoom=true; AG.scaleY=0.003;
                await AG.bakeKeys(); AG.renderGraph();
                bakeFit=coverage()>0.8 && !AG.state.manualZoom;
            } finally { AG.csInterface=previous; }
            AG.renderGraph();
            return {before,after:coverage(),manualZoom:AG.state.manualZoom,failedKeepsZoom,expressionFit,bakeFit,
                unchanged:params===JSON.stringify(AG.state.params.bezier) && expression===AG.buildCurrentExpression()};
        })()`);
        if (speedApplyZoom.after<0.8 || speedApplyZoom.manualZoom || !speedApplyZoom.unchanged || !speedApplyZoom.failedKeepsZoom || !speedApplyZoom.expressionFit || !speedApplyZoom.bakeFit) throw new Error('Speed Apply zoom: '+JSON.stringify(speedApplyZoom));
        console.log(entry+' Speed Apply coverage: '+(speedApplyZoom.before*100).toFixed(2)+'% -> '+(speedApplyZoom.after*100).toFixed(2)+'%');
        checks+=6;
        await cdp('Emulation.setDeviceMetricsOverride', {width:600,height:900,deviceScaleFactor:1,mobile:false});
        await sleep(100);
        const applyShot=await cdp('Page.captureScreenshot',{format:'png'});
        await Deno.writeFile(path.join(output,entry+'-speed-apply-fit.png'),Uint8Array.from(atob(applyShot.data),c=>c.charCodeAt(0)));
        const valueApply = await evaluate(`(async () => {
            AG.state.params.bezier.mode='value'; AG.state.manualZoom=true; AG.scaleY=0.6;
            const previous=AG.csInterface;
            try {
                AG.csInterface={getSystemPath(){return '';},evalScript(code,callback){callback('OK');}};
                await AG.applyToSelected();
            } finally { AG.csInterface=previous; }
            AG.renderGraph();
            return AG.state.manualZoom && AG.scaleY===0.6 && document.getElementById('canvas-speed-tools').classList.contains('hidden');
        })()`);
        if (!valueApply) throw new Error('Value Apply must preserve manual zoom and hide Speed controls');
        checks++;
        const graphFinish = await evaluate(`(async () => {
            const previous=AG.csInterface, previousPosterize=AG.state.posterizeFps, previousLoop=AG.state.loop;
            const results=[];
            try {
                AG.state.posterizeFps=0; AG.state.loop={infinite:false,inCount:0,outCount:0};
                let appliedExpression='';
                AG.csInterface={getSystemPath(){return '';},evalScript(code,callback){
                    const head=AG.hostMethods.applyExpression+'(';
                    if(!code.startsWith(head)) throw new Error('Expected expression Apply');
                    appliedExpression=JSON.parse('['+code.slice(head.length,-2)+']')[0];
                    callback('OK');
                }};
                for(const engineKey of ['elastic','wave','bounce']) {
                    AG.setEngine(engineKey); AG.resetCurrentEngine(); AG.renderGraph();
                    const samples=AG.getSamples(240),expression=AG.buildCurrentExpression();
                    await AG.applyToSelected();
                    results.push({engine:engineKey,gap:Math.abs(1-samples[samples.length-2].v),
                        correctPayload:appliedExpression===expression,expression:appliedExpression});
                }
                AG.setEngine('elastic'); AG.resetCurrentEngine(); AG.renderGraph();
            } finally {AG.csInterface=previous;AG.state.posterizeFps=previousPosterize;AG.state.loop=previousLoop;}
            return results;
        })()`);
        for(const finish of graphFinish) {
            if(!finish.correctPayload || finish.gap>0.002) throw new Error('Preview/Apply finish: '+JSON.stringify(finish));
            const context=vm.createContext({time:1-1e-7,value:0,thisProperty:{numKeys:2},key:i=>({time:i-1,value:i-1})});
            const endValue=new vm.Script(finish.expression).runInContext(context);
            if(Math.abs(endValue-1)>1e-6) throw new Error(entry+' '+finish.engine+' generated Apply expression snaps at end: '+endValue);
            checks+=3;
        }
        await sleep(80);
        const finishShot=await cdp('Page.captureScreenshot',{format:'png'});
        await Deno.writeFile(path.join(output,entry+'-elastic-finish.png'),Uint8Array.from(atob(finishShot.data),c=>c.charCodeAt(0)));
        await cdp('Emulation.setDeviceMetricsOverride', {width:480,height:1100,deviceScaleFactor:1,mobile:false});
        const waveMode=await evaluate(`(async () => {
            AG.setEngine('wave'); AG.resetCurrentEngine();
            document.getElementById('graph-scroll-content').scrollTop=0;
            const smooth=AG.state.params.wave.envelope==='smooth';
            document.querySelector('[data-wave-envelope="constant"]').click();
            const constant=AG.state.params.wave.envelope==='constant' && document.querySelector('[data-wave-envelope="constant"]').getAttribute('aria-pressed')==='true';
            const expression=AG.buildCurrentExpression(),snapshot=AG.getCurrentSnapshot();
            const peaks=ArkaGraphEngine.sample('wave',AG.state.params.wave,3,[1/6,1/2,5/6]).map(p=>p.v);
            const equalPeaks=peaks.every(p=>Math.abs(p-1)<1e-8);
            AG.history.undo();const undo=AG.state.params.wave.envelope==='smooth';
            AG.history.redo();const redo=AG.state.params.wave.envelope==='constant';
            AG.applyPresetState({engine:'wave',params:JSON.parse(JSON.stringify(snapshot.params))});
            const preset=AG.state.params.wave.envelope==='constant' && AG.buildCurrentExpression()===expression;
            const previous=AG.csInterface;
            let appliedExpression='';
            try {
                AG.csInterface={getSystemPath(){return '';},evalScript(code,callback){
                    const head=AG.hostMethods.applyExpression+'(';
                    appliedExpression=JSON.parse('['+code.slice(head.length,-2)+']')[0];callback('OK');
                }};
                await AG.applyToSelected();
            } finally {AG.csInterface=previous;}
            AG.renderGraph();await new Promise(requestAnimationFrame);
            return {smooth,constant,equalPeaks,undo,redo,preset,payload:appliedExpression===expression,expression:appliedExpression};
        })()`);
        if(['smooth','constant','equalPeaks','undo','redo','preset','payload'].some(k=>!waveMode[k])) throw new Error('Wave envelope UI: '+JSON.stringify(waveMode));
        const waveContext=vm.createContext({time:1-1e-7,value:0,thisProperty:{numKeys:2},key:i=>({time:i-1,value:i-1})});
        if(Math.abs(new vm.Script(waveMode.expression).runInContext(waveContext)-1)>1e-6) throw new Error('Constant Wave generated expression finish');
        checks+=8;
        await sleep(180);
        const waveShot=await cdp('Page.captureScreenshot',{format:'png'});
        await Deno.writeFile(path.join(output,entry+'-wave-constant.png'),Uint8Array.from(atob(waveShot.data),c=>c.charCodeAt(0)));
        await evaluate(`document.querySelector('[data-engine="steps"]').click();document.getElementById('graph-scroll-content').scrollTop=0;`);
        await sleep(180);
        const stepsShot=await cdp('Page.captureScreenshot',{format:'png'});
        await Deno.writeFile(path.join(output,entry+'-steps-layout.png'),Uint8Array.from(atob(stepsShot.data),c=>c.charCodeAt(0)));
        await cdp('Emulation.setDeviceMetricsOverride', {width:360,height:700,deviceScaleFactor:1,mobile:false});
        await sleep(80);
        const interactions = await evaluate(`(async () => {
            document.querySelector('[data-view="graph"]').click();
            AG.setEngine('bezier'); AG.state.params.bezier.mode='value'; AG.resetCurrentEngine(); AG.renderGraph();
            const canvas=AG.dom.canvas, r=canvas.getBoundingClientRect();
            const p=AG.toCanvas(0.42,0);
            canvas.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,detail:1,button:0,clientX:r.left+p.x/canvas.width*r.width,clientY:r.top+p.y/canvas.height*r.height}));
            document.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,clientX:r.left+r.width*0.42,clientY:r.top-30}));
            await new Promise(requestAnimationFrame);
            const live=!!AG.state.dragging && AG.scaleY<0.98;
            document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
            AG.state.manualZoom=true; AG.scaleY=2;
            canvas.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
            const doubleFit=!AG.state.manualZoom && AG.scaleY<0.98 && document.getElementById('canvas-zoom-hint').textContent==='Fit Overshoot';
            AG.setEngine('custom'); AG.renderGraph();
            const before=AG.state.params.custom.anchors.length;
            const q=AG.toCanvas(0.4,0.1);
            const coords={bubbles:true,button:0,clientX:r.left+q.x/canvas.width*r.width,clientY:r.top+q.y/canvas.height*r.height};
            canvas.dispatchEvent(new MouseEvent('mousedown',Object.assign({detail:1},coords)));
            document.dispatchEvent(new MouseEvent('mouseup',coords));
            const immediate=AG.state.params.custom.anchors.length===before+1;
            canvas.dispatchEvent(new MouseEvent('mousedown',Object.assign({detail:2},coords)));
            document.dispatchEvent(new MouseEvent('mouseup',coords));
            canvas.dispatchEvent(new MouseEvent('dblclick',coords));
            await new Promise(resolve=>setTimeout(resolve,550));
            const customFit=AG.state.params.custom.anchors.length===before;
            document.querySelector('[data-view="text"]').click();
            document.querySelector('#text-presets-grid [data-preset-id="trackingSpread"]').click();
            document.querySelector('[data-text-mode="in"]').click();
            function slider(label,value) {
                const col=Array.from(document.querySelectorAll('#text-tweak-sliders-grid .text-tweak-col')).find(e=>e.querySelector('.text-tweak-label').textContent===label);
                const input=col.querySelector('input');input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));
            }
            slider('STAGGER DELAY',0); slider('TRACKING',120); slider('POWER',20);
            const first=AG.dom.textPreviewRender.firstElementChild;
            ArkaGraphTextPreview.stop(); ArkaGraphTextPreview.renderAt(0.3);
            const low=first.style.transform;
            slider('POWER',200); ArkaGraphTextPreview.stop(); ArkaGraphTextPreview.renderAt(0.3);
            const high=first.style.transform;
            const power=low!==high && first===AG.dom.textPreviewRender.firstElementChild;
            ArkaGraphTextPreview.renderAt(0);const entry=first.style.transform;
            ArkaGraphTextPreview.renderAt(1.21);const settled=first.style.transform;
            const tracking=entry!==settled && getComputedStyle(AG.dom.textPreviewRender).gap==='0px' && AG.dom.textPreviewRender.style.letterSpacing==='';
            slider('POWER',100);
            const running=ArkaGraphTextPreview.isRunning();
            document.querySelector('[data-view="graph"]').click();
            const stopped=!ArkaGraphTextPreview.isRunning();
            AG.setEngine('bezier'); AG.resetCurrentEngine();
            return {live,doubleFit,immediate,customFit,power,tracking,running,stopped};
        })()`);
        if (Object.values(interactions).some(value=>!value)) throw new Error('Graph/text interactions: '+JSON.stringify(interactions));
        checks+=Object.keys(interactions).length;
        const typewriter = await evaluate(`(() => {
            document.querySelector('[data-view="text"]').click();
            document.querySelector('#text-presets-grid [data-preset-id="typewriterCursor"]').click();
            const col=Array.from(document.querySelectorAll('#text-tweak-sliders-grid .text-tweak-col')).find(e=>e.querySelector('.text-tweak-label').textContent==='BLINK SPEED');
            const input=col.querySelector('input');
            const range=input.min==='0.1' && input.step==='0.1';
            input.value='0.1';input.dispatchEvent(new Event('input',{bubbles:true}));
            const value=AG.state.textPresetOverrides.typewriterCursor.cursorBlinkRate===0.1;
            const payload=AG.resolveTextAnimationPreset(TEXT_PRESETS.typewriterCursor,'both',null,AG.state.textPresetOverrides.typewriterCursor);
            const forwarded=payload.cursorBlinkRate===0.1;
            const preview=!!document.querySelector('#text-preview-render .preview-cursor-char');
            document.querySelector('[data-view="graph"]').click();
            return {range,value,forwarded,preview};
        })()`);
        if(Object.values(typewriter).some(v=>!v))throw new Error('Typewriter slow blink: '+JSON.stringify(typewriter));
        checks+=Object.keys(typewriter).length;
        await evaluate(`document.querySelector('[data-view="shake"]').click()`);
        await sleep(300);
        const trail = await evaluate(`window.__trailNode=document.querySelector('#shake-preview-trail .shake-trail-dot'); !!window.__trailNode`);
        await sleep(300);
        if (!trail || !await evaluate(`window.__trailNode===document.querySelector('#shake-preview-trail .shake-trail-dot')`)) throw new Error('Trail DOM recreated');
        await evaluate(`document.querySelector('#shake-pv-play').click(); document.querySelector('[data-view="graph"]').click(); document.querySelector('[data-view="shake"]').click(); window.__pausedTime=ArkaGraphShakePreview.getTime()`);
        await sleep(200);
        if (!await evaluate(`ArkaGraphShakePreview.getTime()===window.__pausedTime`)) throw new Error('Paused preview restarted on tab switch');
        checks+=2;
        const renderChecks = await evaluate(`(async () => {
            document.querySelector('[data-view="graph"]').click();
            await new Promise(requestAnimationFrame);
            let paints=0;
            const clear=AG.ctx.clearRect;
            AG.ctx.clearRect=function(){paints++;return clear.apply(this,arguments);};
            for(let i=0;i<200;i++) AG.draw();
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            const coalesced=paints===1;
            document.querySelector('[data-view="shake"]').click();
            paints=0;
            AG.draw();
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            const hidden=paints===0;
            AG.ctx.clearRect=clear;
            return {coalesced,hidden};
        })()`);
        if (!renderChecks.coalesced || !renderChecks.hidden) throw new Error('Render scheduling: '+JSON.stringify(renderChecks));
        checks+=2;
        const shot = await cdp('Page.captureScreenshot', {format:'png'});
        await Deno.writeFile(path.join(output, entry+'-ui-360x700.png'), Uint8Array.from(atob(shot.data), c=>c.charCodeAt(0)));
    }
    if (errors.length) throw new Error('Browser runtime errors: '+errors.join('\n'));
    console.log('PASS: '+checks+' browser layout, DPI, canvas, and preview lifecycle checks ('+entries.join(' + ')+')');
} finally {
    if (socket?.readyState === WebSocket.OPEN) {
        try { socket.send(JSON.stringify({id:999999,method:'Browser.close'})); } catch {}
        socket.close();
    }
    try { browser.kill('SIGTERM'); } catch {}
    await server.shutdown();
}
