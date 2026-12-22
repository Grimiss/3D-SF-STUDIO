/* User-selected posters, stored locally across studio sessions. */
window.studioPosters=(()=>{
 const posters=scene.filter(o=>o.art), key='sf-custom-posters-v1';
 const dlg=document.createElement('dialog');dlg.id='studioPosterDialog';dlg.setAttribute('aria-labelledby','studioPosterTitle');
 dlg.innerHTML='<header><h2 id="studioPosterTitle">Poster settings</h2><button type="button" aria-label="Close posters" title="Close">×</button></header><div class="posterList"></div><p role="status" class="posterStatus"></p>';
 document.body.append(dlg);
 const css=document.createElement('style');css.textContent=`
 #studioPosterDialog{position:fixed;inset:0;margin:auto;z-index:3000;width:min(820px,94vw);max-height:88dvh;overflow:auto;box-sizing:border-box;padding:18px;border:1px solid #67696b;border-radius:12px;background:#242629;color:#eee;font:14px system-ui}
 #studioPosterDialog::backdrop{background:#0009}
 #studioPosterDialog header{display:flex;position:static;align-items:center;justify-content:space-between;padding:0 0 16px;background:none;border:none}
 #studioPosterDialog h2{margin:0;font-size:21px}
 #studioPosterDialog .posterList{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px}
 #studioPosterDialog article{display:flex;flex-direction:column;gap:9px;min-width:0}
 #studioPosterDialog article canvas{width:100%;height:auto;max-height:180px;background:#101114;object-fit:contain;position:static;display:block;border:4px solid #3c3d40;box-sizing:border-box}
 #studioPosterDialog button{min-height:36px;border-radius:5px;border:1px solid #6c6d70;background:#383a3d;color:#eee;padding:6px 12px;cursor:pointer}
 #studioPosterDialog button:disabled{opacity:.4}
 #studioPosterDialog .posterStatus{min-height:20px;margin:12px 0 0;color:#e9c997}
 `;document.head.append(css);
 let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
 const list=dlg.querySelector('.posterList'), status=dlg.querySelector('.posterStatus');
 const inputs=[], previews=[], resets=[];
 function update(){posterRevision++;dirty=true;if(dlg.open)refresh()}
 function refresh(){posters.forEach((o,i)=>{const c=previews[i].getContext('2d');c.textAlign='center';c.textBaseline='middle';printArt(c,o);resets[i].disabled=!saved[o.txt]})}
 function restore(o){const data=saved[o.txt];if(!data)return;const im=new Image();im.onload=()=>{o.customPoster=im;update()};im.src=data}
 function persist(next){localStorage.setItem(key,JSON.stringify(next));saved=next}
 posters.forEach((o,i)=>{
  const article=document.createElement('article'),label=document.createElement('strong');label.textContent=({'SILKEN STRINGS':'Left station','CHORUS WARMTH':'Right station','GRIMISS AMBIENT':'Lounge'})[o.txt]||'Poster '+(i+1);
  const preview=document.createElement('canvas');preview.width=512;preview.height=640;preview.style.aspectRatio=String(Math.hypot(...o.p[1].map((v,j)=>v-o.p[0][j]))/Math.hypot(...o.p[2].map((v,j)=>v-o.p[0][j])));preview.style.height='auto';preview.style.objectFit='fill';
  const input=document.createElement('input');input.type='file';input.accept='image/*';input.hidden=true;
  const change=document.createElement('button');change.textContent='Change image';change.onclick=()=>input.click();
  const reset=document.createElement('button');reset.textContent='Restore original';reset.onclick=()=>{try{const next={...saved};delete next[o.txt];persist(next);o.customPoster=null;status.textContent='Poster restored.';update()}catch(e){status.textContent='Could not save this change.'}};
  input.onchange=async()=>{const file=input.files[0];input.value='';if(!file)return;let url;change.disabled=true;try{
   url=URL.createObjectURL(file);const source=new Image();source.src=url;await source.decode();
   const scale=Math.min(1,1400/Math.max(source.naturalWidth,source.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(source.naturalWidth*scale));canvas.height=Math.max(1,Math.round(source.naturalHeight*scale));const c=canvas.getContext('2d');c.fillStyle='#151515';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(source,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/jpeg',.82),im=new Image();im.src=data;await im.decode();persist({...saved,[o.txt]:data});o.customPoster=im;status.textContent='Poster saved for future sessions.';update();
  }catch(e){status.textContent='Could not save this image. Try a smaller JPG, PNG or WebP.'}finally{if(url)URL.revokeObjectURL(url);change.disabled=false}};
  article.append(label,preview,change,input,reset);list.append(article);inputs.push(input);previews.push(preview);resets.push(reset);restore(o)
 });
 dlg.querySelector('header button').onclick=()=>dlg.close();
 dlg.addEventListener('click',e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}});
 function open(){status.textContent='';if(!dlg.open)dlg.showModal();refresh()}
 document.getElementById('posterSettings').addEventListener('click',open);
 return {open}
})();
