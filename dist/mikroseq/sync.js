import {integrateMikroseq} from './adapter.js';
const repo='Grimiss/mikroSEQ',branch='main',artifact='dist/GRIMISS_mAMB_v0_7.html';
const bundledRevision='8055da9a741291e7a1ddfc529921cb070f221262';
const badge=document.getElementById('mikroSource');
const show=(message,detail='')=>{mikroFrame.dataset.source=message;badge.textContent=message;badge.title=detail};
async function get(url,signal){
 const r=await fetch(url,{signal,credentials:'omit',cache:'no-cache'});if(!r.ok)throw Error(r.status+' '+url);return r;
}
async function mount(html){
 const adapted=integrateMikroseq(html.replaceAll('\r\n','\n'));
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{mikroRegistration=null;reject(Error('Instrument startup timed out'))},18000);
  mikroRegistration=api=>{
   // Wait for loading of the upstream instrument's musical documents.
   Promise.resolve(api.ready).then(()=>{if(mikroRegistration!==accept)return;clearTimeout(timer);mikroRegistration=null;resolve(api)},reject);
  };
  const accept=mikroRegistration;
  mikroFrame.srcdoc=adapted;
 });
}
async function sync(){
 show('Checking GitHub…',repo+'/'+branch);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 let api,sha;
 try{
  ({sha}=await (await get('https://api.github.com/repos/'+repo+'/commits/'+branch,controller.signal)).json());
  if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Missing Git revision');
  const html=await (await get('https://raw.githubusercontent.com/'+repo+'/'+sha+'/'+artifact,controller.signal)).text();
  clearTimeout(timeout);api=await mount(html);show('GitHub · '+sha.slice(0,7),repo+' / '+sha);
 }catch(e){
  clearTimeout(timeout);controller.abort();mikroFrame.dataset.sourceError=String(e);
  console.warn('mikroSEQ using bundled GitHub revision',e);
  try{
   const html=await (await get('./mikroseq/upstream.html')).text();
   api=await mount(html);show('Local backup · '+bundledRevision.slice(0,7),repo+' / '+bundledRevision+' · '+e.message);
  }catch(error){mikroRegistration=null;mikroStatus.textContent='mikroSEQ unavailable';show('Load failed',error.message);console.error(error);return}
 }
 mikroApi=api;mikroStatus.textContent='mikroSEQ · Ch 4 · Ready';mikroSync.disabled=false;document.getElementById('mikroStop').disabled=false;
 hardware.mikroReady?.();
 if(mikroRoom.classList.contains('open'))wakeMikro();
}
sync();
