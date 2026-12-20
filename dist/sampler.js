export function samplerSource(path,code,worklet){
  function replace(a,b){
    if(code.split(a).length!==2)throw Error('Sampler integration changed: '+path);
    code=code.replace(a,()=>b);
  }
  if(path==='src/main.ts'){
    replace('import "./style.css";','');
    code=code.replaceAll('import.meta.env.PROD','false').replaceAll('import.meta.env.BASE_URL','""');
    code+='\nwindow.addEventListener("keydown",e=>{if(e.key==="Escape"&&!document.querySelector("dialog[open]"))parent.sfAudio.leaveSampler()});\nparent.sfAudio.samplerLoaded(gmcHost);';
    replace('!output.setSinkId','true');
    replace('output.setSinkId\n    ?', 'false\n    ?');
  }
  if(path==='src/audio/engine.ts'){
    replace('this.output.connect(c.destination);',`const feed=c.createMediaStreamDestination();
      this.output.connect(feed);parent.sfAudio.samplerFeed(feed.stream);`);
    replace('`\${import.meta.env.BASE_URL}crusher.js`',JSON.stringify(worklet));
  }
  if(path==='src/audio/input.ts')replace('`\${import.meta.env.BASE_URL}capture.js`',JSON.stringify(worklet));
  return code;
}
