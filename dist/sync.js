import {samplerSource} from './sampler.js';
let compilerPromise;
import {patches,transport} from './bridge.js';

function integrate(path,code){
  function edit(a,b){
    if(code.split(a).length!==2) throw Error('Studio connection changed in '+path+': '+a.slice(0,35));
    code=code.replace(a,()=>b);
  }
  for(const [a,b] of patches[path]||[]){
    if(a==='\n') code+=b;
    else edit(a,b);
  }
  if(path==='src/audio.ts'){
    edit('new AudioContext()', 'window.parent.sfAudio.context()');
    edit('gain.connect(c.destination)','gain.connect(window.parent.sfAudio.drums())');
  }
  if(path==='src/kit-builder.ts')edit('s.connect(this.engine.context!.destination)','s.connect(window.parent.sfAudio.drums())');
  if(path==='src/main.ts'){
    edit('import "./style.css";','');
    edit('seq.onEvent = (e) => {','seq.onEvent = (e) => { if(e.type!=="trigger")window.parent.sfAudio.drumState(e.type);');
    code+='\n'+transport;
  }
  if(path==='src/sequencer.ts'){
    edit('async play() {',`external=false; pulses=0; transportId=0;
    clock(time, bpm) {
        if (!this.external) return;
        if (Number.isFinite(bpm)) this.bpm = bpm;
        if (!this.timer) return;
        if (this.pulses++ % 6 === 0) {
            const now = this.engine.context.currentTime;
            const delay = Number.isFinite(time) ? (time - window.parent.performance.now()) / 1000 : 0;
            this.next = now + Math.max(.006, delay) + (this.tick % 2 ? 15 * this.swing / this.bpm : 0);
            if (delay < -.12) { this.tick++; return; }
            this.schedule();
        }
    }
      async play(){const id=++this.transportId;`);
    edit('if (this.timer) return;', 'if(this.timer||id!==this.transportId)return;this.pulses=0;');
    edit('() => this.schedule()', '()=>{if(!this.external)this.schedule()}');
    edit('while (this.next <','while (this.external || this.next <');
    edit('this.tick++;','this.tick++;if(this.external)break;');
    edit('pause() {','pause() {this.transportId++;');
  }
  return code;
}

async function prepare(repo,branch,ds,signal){
  async function get(url){
    const r=await fetch(url,{signal,credentials:'omit',cache:'no-cache'});
    if(!r.ok)throw Error(r.status+' '+url);
    return r;
  }
  // Resolve once to avoid combining files from different revisions.
  const {sha}=await (await get('https://api.github.com/repos/Grimiss/'+repo+'/commits/'+branch)).json();
  if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Missing Git revision');
  const root='https://raw.githubusercontent.com/Grimiss/'+repo+'/'+sha+'/';
  const read=async path=>(await (await get(root+path)).text()).replaceAll('\r\n','\n');
  const doc=new DOMParser().parseFromString(await read('index.html'),'text/html');
  const sampler=ds==="sampler";
  const compiler=ds?compilerPromise??=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/typescript@5.7.3/lib/typescript.js';
    script.onload=()=>resolve(window.ts);script.onerror=()=>reject(Error('TypeScript unavailable'));
    document.head.append(script);
  }):null;
  compiler?.catch(()=>{});
  const urls=new Map();
  function resolvePath(ref,path){
    const u=new URL(ref,'https://instrument.invalid/'+path);
    if(u.host!=='instrument.invalid')throw Error('Unexpected dependency '+ref);
    return u.pathname.slice(1);
  }
  function file(path){
    if(!urls.has(path))urls.set(path,build(path));
    return urls.get(path);
  }
  async function build(path){
    const css=path.endsWith('.css');
    let body=await read(path);
    if(sampler){
      const worker=path==='src/audio/engine.ts'?'crusher':path==='src/audio/input.ts'?'capture':null;
      body=samplerSource(path,body,worker?await file('public/'+worker+'.js'):null);
      if(css)body=body.replaceAll('/fonts/',root+'public/fonts/');
    }else body=integrate(path,body);
    if(css){
      body=body.replace(/url\(\s*["']?(\.\.?\/[^"')]+)["']?\)/g,(_,ref)=>
        'url("'+root+resolvePath(ref,path)+'")');
    }else{
      if(path.endsWith('.ts')){
        const ts=await compiler;
        body=ts.transpileModule(body,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
      }
      if(path==='src/audio/client.js'){
        const worklet=await file('src/audio/worklet.js');
        body=body.replace(/new URL\("\.\/worklet\.js[^"]*",\s*import.meta.url\)/,JSON.stringify(worklet));
        if(!body.includes(worklet))throw Error('Worklet connection changed');
      }
      const deps=[...body.matchAll(/\b(?:from|import)\s*["'](\.\.?\/[^"']+)["']/g)];
      await Promise.all(deps.map(async ([statement,ref])=>{
        let dep=resolvePath(ref,path);
        if(ds&&!dep.endsWith('.ts'))dep=dep.replace(/\.js$/,'')+'.ts';
        const url=await file(dep);
        body=body.replaceAll(statement,statement.replace(ref,url));
      }));
    }
    return URL.createObjectURL(new Blob([body],{type:css?'text/css':'text/javascript'}));
  }
  if(ds){
    const style=doc.createElement('link');style.rel='stylesheet';style.href='src/style.css';doc.head.append(style);
  }
  doc.querySelectorAll('link[href^="https:"]').forEach(el=>el.remove());
  await Promise.all([...doc.querySelectorAll('script[src],link[rel="stylesheet"]')].map(async el=>{
    const prop=el.tagName==='SCRIPT'?'src':'href';
    el[prop]=await file(resolvePath(el.getAttribute(prop),'index.html'));
  }));
  return {html:'<!doctype html>'+doc.documentElement.outerHTML,sha};
}

async function sync(frame,folder,repo,branch,ds){
  const button=document.createElement('small');
  button.style.cssText='font:11px system-ui;color:#bebaca;white-space:nowrap';
  frame.parentElement.querySelector('nav')?.append(button);
  function show(msg){frame.dataset.source=msg;button.textContent=msg}
  show('Checking GitHub…');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
    const {html,sha}=await prepare(repo,branch,ds,controller.signal);
    clearTimeout(timer);
    const key=ds==='sampler'?'samplerLoaded':ds?'drumLoaded':'loaded',old=window.sfAudio[key];
    await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{window.sfAudio[key]=old;reject(Error('Startup timeout'))},6000);
      window.sfAudio[key]=function(api){
        old.call(this,api);clearTimeout(timeout);window.sfAudio[key]=old;resolve();
      };
      frame.srcdoc=html;
    });
    show('GitHub · '+sha.slice(0,7));
    button.title=repo+' / '+branch+' / '+sha;
  }catch(e){
    clearTimeout(timer);controller.abort();
    console.warn(repo+' using bundled copy',e);
    show('Local backup');button.title=String(e);
    frame.src=folder+'/index.html';frame.removeAttribute('srcdoc');
  }
}
sync(document.getElementById('polyFrame'),'poly','GRIMISS-SF-POLY','main',false);
sync(document.getElementById('drumFrame'),'ds','DS-9-Drum-Machine','pages-release',true);

sync(document.getElementById('sampleFrame'),'gmc','GMC-9000-Sample-Pads','development','sampler');
