/* Independent Web Audio host adapter for the unchanged FXP10 core. */
(function(root){
'use strict';
const assets={
 age:'Assets/audio/character/Age Noise Loop.wav',
 hiss:'Assets/audio/character/Tape Hiss Loop.wav',
 reverb:'Assets/audio/irs/04_ST_Hall_05.wav'
};
const cache=new WeakMap();
function loadAssets(ctx){
 if(!cache.has(ctx)){
  const loading=Promise.all(Object.entries(assets).map(async ([key,url])=>{
   const response=await fetch(url);
   if(!response.ok)throw Error('Missing FX Lab asset: '+url);
   return [key,await ctx.decodeAudioData(await response.arrayBuffer())];
  })).then(Object.fromEntries);
  cache.set(ctx,loading);
  loading.catch(()=>cache.delete(ctx));
 }
 return cache.get(ctx);
}
const clone=s=>JSON.parse(JSON.stringify(s));
async function create(ctx,{state,onState=()=>{}}={}){
 if(!ctx?.createGain)throw TypeError('Supply the host AudioContext');
 const S=root.SFInsertStage1,L=root.SFFXLibrary;
 const media=await loadAssets(ctx);
 const normal=s=>S.normalize(s??{tracks:[{mode:2,slots:[]}],aux:[{mode:0,slots:[]},{mode:0,slots:[]}]},1);
 let current=normal(state),disposed=false;
 const controller=S.create(ctx,()=>current,()=>onState(clone(current)),{
  hallIR:()=>media.reverb,characterAsset:key=>media[key],createLegacyEffect:root.SFFXLegacy.createLegacyEffect
 });
 let rack;
 try{rack=controller.ensure(0);}catch(error){controller.dispose();throw error;}
 const check=()=>{if(disposed)throw Error('FX Lab has been disposed');};
 return {
  input:rack.input,output:rack.output,controller,
  getState:()=>clone(current),
  setState(value){check();current=normal(value);controller.restore();onState(clone(current));},
  setEffect(slot,algorithm){check();if(algorithm!==null&&!Object.hasOwn(L.C,algorithm))throw Error('Unknown effect: '+algorithm);controller.change(0,slot,{algorithm});},
  dispose(){if(!disposed){disposed=true;controller.dispose();}},
 };
}
root.SoundFactoryFXLab=Object.freeze({create});
})(globalThis);

